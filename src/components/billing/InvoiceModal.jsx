/**
 * @file InvoiceModal.jsx
 * @description Create & Edit Modal for IT Company Quotations and Invoices (GST & Non-GST).
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Plus,
  Trash2,
  Save,
  FileText,
  Building,
  Package,
  User,
  CreditCard,
  Percent,
  CheckCircle
} from 'lucide-react';
import { invoiceService } from '../../services/invoiceService';
import { formatCurrency } from '../../utils/formatters';
import { round2, parseNum, computeReverseGrandTotal, formatCustomerNameWithMr, resolveServiceSacCode } from '../../utils/billingCalc';

function getIndianFinancialYear(dateInput) {
  const d = dateInput ? new Date(dateInput) : new Date();
  const safe = Number.isNaN(d.getTime()) ? new Date() : d;
  const year = safe.getFullYear();
  const month = safe.getMonth() + 1;
  const startYear = month >= 4 ? year : year - 1;
  return `${startYear}-${startYear + 1}`;
}

function parseTermsList(rawTerms) {
  if (!rawTerms || !String(rawTerms).trim()) return [''];
  const lines = String(rawTerms)
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(Boolean);
  return lines.length > 0 ? lines : [''];
}

export default function InvoiceModal({
  isOpen,
  onClose,
  editingInvoice,
  initialDocType = 'invoice',
  company,
  companies = [],
  onSaved,
  showToast
}) {
  const companyOptions = Array.isArray(companies) && companies.length > 0
    ? companies
    : (company ? [company] : []);
  const defaultCompanyObj = companyOptions.find(c => Number(c.is_default) === 1) || companyOptions[0] || company || null;

  const [selectedCompanyId, setSelectedCompanyId] = useState('');
  const [docType, setDocType] = useState(initialDocType);
  const [billType, setBillType] = useState('gst');
  const [docNumber, setDocNumber] = useState('');
  const [issueDate, setIssueDate] = useState(new Date().toISOString().split('T')[0]);
  const [status, setStatus] = useState('draft');

  // Customer Details
  const [clientName, setClientName] = useState('');
  const [clientCompany, setClientCompany] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [clientAddress, setClientAddress] = useState('');
  const [clientCity, setClientCity] = useState('');
  const [clientState, setClientState] = useState('');
  const [clientPincode, setClientPincode] = useState('');
  const [clientGstin, setClientGstin] = useState('');

  // Product dropdown presets (each color/item listed separately)
  const PRODUCT_PRESET_OPTIONS = [
    'Premium Wooden Diary Gift Combo',
    'Premium Diary Gift Combo – Blue',
    'Premium Diary Gift Combo – Brown',
    'Premium Diary Gift Combo – Black',
    'Premium Wooden Finished Frame Calendar'
  ];

  // Service & Product Line Items (manual text entry or product dropdown selection)
  const createBlankItem = (itemType = 'service') => ({
    id: Date.now() + Math.random(),
    item_type: itemType,
    service_title: '',
    is_custom: false,
    description: '',
    sac_code: '',
    unit: itemType === 'product' ? 'Unit' : 'Project',
    metric_type: 'qnt',
    qty: itemType === 'product' ? 1 : '',
    tenure: '',
    rate: '',
    amount: 0
  });

  const [serviceItems, setServiceItems] = useState(() => [createBlankItem('service')]);
  const [productItems, setProductItems] = useState([]);

  // Editable Tax & Discount Details
  const [taxType, setTaxType] = useState('cgst_sgst'); // 'cgst_sgst' or 'igst'
  const [cgstRate, setCgstRate] = useState('');
  const [sgstRate, setSgstRate] = useState('');
  const [igstRate, setIgstRate] = useState('');
  const [discountType, setDiscountType] = useState('flat'); // 'flat' or 'percent'
  const [discountValue, setDiscountValue] = useState(0);
  const createBlankAdditionalCharge = () => ({
    id: Date.now() + Math.random(),
    label: '',
    amount: ''
  });
  const [additionalChargesList, setAdditionalChargesList] = useState(() => [createBlankAdditionalCharge()]);
  const [roundOff, setRoundOff] = useState('');
  const [lockGrandTotal, setLockGrandTotal] = useState(false);
  const [targetGrandTotal, setTargetGrandTotal] = useState('');
  const [isGrandTotalFocused, setIsGrandTotalFocused] = useState(false);
  const baselineItemsRef = useRef(null);

  // Bank, Terms & Notes
  const [bankName, setBankName] = useState('');
  const [bankAccount, setBankAccount] = useState('');
  const [bankIfsc, setBankIfsc] = useState('');
  const [bankBranch, setBankBranch] = useState('');
  const [bankHolder, setBankHolder] = useState('');
  const [bankUpi, setBankUpi] = useState('');
  const [notes, setNotes] = useState('');
  const [termsList, setTermsList] = useState(['']);

  const [saving, setSaving] = useState(false);

  const selectedCompanyObj = companyOptions.find(c => Number(c.id) === Number(selectedCompanyId))
    || defaultCompanyObj;

  const handleCompanyChange = async (newCompanyId) => {
    setSelectedCompanyId(newCompanyId);
    const chosen = companyOptions.find(c => Number(c.id) === Number(newCompanyId));
    if (chosen) {
      setBankName(chosen.bank_name || '');
      setBankAccount(chosen.bank_account_no || '');
      setBankIfsc(chosen.bank_ifsc_code || '');
      setBankBranch(chosen.bank_branch || '');
      setBankHolder(chosen.bank_account_holder || chosen.company_name || '');
      setBankUpi(chosen.bank_upi_id || '');
    }
    if (!editingInvoice) {
      const nextNum = await fetchNextDocumentNumber(docType, issueDate, newCompanyId);
      setDocNumber(nextNum);
    }
  };

  // Fetch next available sequential number isolated per company (e.g. AP/2026-2027/001, IPO/2026-2027/001)
  const fetchNextDocumentNumber = async (targetDocType, targetIssueDate, targetCompanyId = null) => {
    const resolvedCompId = targetCompanyId || selectedCompanyId || defaultCompanyObj?.id || null;
    const chosenComp = companyOptions.find(c => Number(c.id) === Number(resolvedCompId)) || defaultCompanyObj;
    const docPrefix = String(chosenComp?.doc_number_prefix || 'AP').trim().toUpperCase() || 'AP';
    const fy = getIndianFinancialYear(targetIssueDate);
    const fyPrefix = `${docPrefix}/${fy}/`;
    const escapedPrefix = docPrefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const escapedFy = fy.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`^${escapedPrefix}/${escapedFy}/(\\d+)$`, 'i');

    try {
      const apiNext = await invoiceService.getNextNumber(targetDocType, targetIssueDate, resolvedCompId).catch(() => null);
      if (apiNext) {
        return apiNext;
      }

      const existingDocs = await invoiceService.getDocuments({
        doc_type: targetDocType,
        company_id: resolvedCompId || undefined
      }).catch(() => null);

      if (Array.isArray(existingDocs)) {
        const usedNumbers = new Set();
        for (const doc of existingDocs) {
          if (resolvedCompId && Number(doc.company_id) !== Number(resolvedCompId)) continue;
          const m = doc.doc_number && String(doc.doc_number).trim().match(regex);
          if (m) {
            const val = parseInt(m[1], 10);
            if (val > 0) usedNumbers.add(val);
          }
        }
        let candidate = 1;
        while (usedNumbers.has(candidate)) {
          candidate++;
        }
        return `${fyPrefix}${String(candidate).padStart(3, '0')}`;
      }
    } catch {
      // Fallback below
    }

    return `${fyPrefix}001`;
  };

  // Initialize form
  useEffect(() => {
    if (isOpen) {
      loadInitialData();
    }
  }, [isOpen, editingInvoice, initialDocType]);

  const loadInitialData = async () => {
    if (editingInvoice) {
      setDocType(editingInvoice.doc_type || 'invoice');
      setBillType(editingInvoice.bill_type || 'gst');
      setDocNumber(editingInvoice.doc_number || '');
      setIssueDate(editingInvoice.issue_date ? editingInvoice.issue_date.split('T')[0] : '');
      setStatus(editingInvoice.status || 'draft');

      setClientName(editingInvoice.client_name || '');
      setClientCompany(editingInvoice.client_company || '');
      setClientPhone(editingInvoice.client_phone || '');
      setClientEmail(editingInvoice.client_email || '');
      setClientAddress(editingInvoice.client_address || '');
      setClientCity(editingInvoice.client_city || '');
      setClientState(editingInvoice.client_state || '');
      setClientPincode(editingInvoice.client_pincode || '');
      setClientGstin(editingInvoice.client_gstin || '');

      let parsedItems = [];
      if (Array.isArray(editingInvoice.items)) {
        parsedItems = editingInvoice.items;
      } else if (typeof editingInvoice.items === 'string') {
        try {
          parsedItems = JSON.parse(editingInvoice.items);
        } catch {
          parsedItems = [];
        }
      }

      const mapLoadedItem = (it, idx, itemType) => {
        const title = (it.service_title || it.title || it.product_name || '').trim();
        if (itemType === 'service') {
          const metricType = it.metric_type === 'tenure' ? 'tenure' : 'qnt';
          const manualAmt = it.amount !== undefined && it.amount !== null ? parseFloat(it.amount) || 0 : parseFloat(it.rate) || 0;
          return {
            ...it,
            id: it.id || `${itemType}-${idx + 1}`,
            item_type: 'service',
            service_title: title,
            metric_type: metricType,
            qty: it.qty ?? '',
            tenure: it.tenure ?? '',
            rate: manualAmt,
            amount: Math.round(manualAmt * 100) / 100
          };
        }
        const qty = (it.qty !== undefined && it.qty !== null && String(it.qty).trim() !== '') ? parseNum(it.qty, 0) : 1;
        let rate = parseNum(it.rate, 0);
        const savedAmt = parseNum(it.amount, 0);
        if (rate === 0 && savedAmt > 0 && qty > 0) {
          rate = round2(savedAmt / qty);
        }
        return {
          ...it,
          id: it.id || `${itemType}-${idx + 1}`,
          item_type: itemType,
          service_title: title,
          sac_code: resolveServiceSacCode({ ...it, item_type: itemType, service_title: title }),
          is_custom: Boolean(title && !PRODUCT_PRESET_OPTIONS.includes(title)),
          qty,
          rate,
          amount: round2(qty * rate)
        };
      };

      setServiceItems(
        parsedItems
          .filter(it => it.item_type !== 'product')
          .map((it, idx) => mapLoadedItem(it, idx, 'service'))
      );
      setProductItems(
        parsedItems
          .filter(it => it.item_type === 'product')
          .map((it, idx) => mapLoadedItem(it, idx, 'product'))
      );

      const editTaxType = editingInvoice.tax_type === 'igst' ? 'igst' : 'cgst_sgst';
      setTaxType(editTaxType);
      const parsedEditGst = parseFloat(editingInvoice.gst_rate);
      const taxableVal = Math.max(0, (parseFloat(editingInvoice.subtotal) || 0) - (parseFloat(editingInvoice.discount_amount) || 0));
      const cgstAmt = parseFloat(editingInvoice.cgst_amount) || 0;
      const sgstAmt = parseFloat(editingInvoice.sgst_amount) || 0;

      if (editTaxType === 'igst') {
        setIgstRate(Number.isNaN(parsedEditGst) ? '' : String(parsedEditGst));
        setCgstRate('');
        setSgstRate('');
      } else {
        let resolvedCgst = editingInvoice.cgst_rate;
        let resolvedSgst = editingInvoice.sgst_rate;
        if (resolvedCgst === undefined || resolvedSgst === undefined) {
          if (taxableVal > 0 && Math.abs(cgstAmt - sgstAmt) > 0.01) {
            resolvedCgst = Math.round((cgstAmt / taxableVal) * 10000) / 100;
            resolvedSgst = Math.round((sgstAmt / taxableVal) * 10000) / 100;
          } else {
            const half = Number.isNaN(parsedEditGst) ? 0 : Math.round((parsedEditGst / 2) * 100) / 100;
            resolvedCgst = half;
            resolvedSgst = half;
          }
        }
        setCgstRate(String(resolvedCgst));
        setSgstRate(String(resolvedSgst));
        setIgstRate('');
      }

      if (parseFloat(editingInvoice.discount_rate) > 0) {
        setDiscountType('percent');
        setDiscountValue(editingInvoice.discount_rate);
      } else {
        setDiscountType('flat');
        setDiscountValue(parseFloat(editingInvoice.discount_amount) || 0);
      }

      let loadedExtraCharges = [];
      if (Array.isArray(editingInvoice.additional_charges_details)) {
        loadedExtraCharges = editingInvoice.additional_charges_details;
      } else if (typeof editingInvoice.additional_charges_details === 'string' && editingInvoice.additional_charges_details.trim()) {
        try {
          const parsedExtra = JSON.parse(editingInvoice.additional_charges_details);
          if (Array.isArray(parsedExtra)) loadedExtraCharges = parsedExtra;
        } catch {
          loadedExtraCharges = [];
        }
      }
      const mappedExtra = loadedExtraCharges
        .map((ch, idx) => ({
          id: ch?.id || `charge-${idx + 1}`,
          label: String(ch?.label ?? ch?.title ?? '').trim(),
          amount: ch?.amount !== undefined && ch?.amount !== null && parseFloat(ch.amount) > 0 ? String(ch.amount) : ''
        }))
        .filter(ch => ch.label || ch.amount);
      if (mappedExtra.length > 0) {
        setAdditionalChargesList(mappedExtra);
      } else if (parseFloat(editingInvoice.additional_charges) > 0) {
        setAdditionalChargesList([{ id: 'charge-1', label: 'Additional Charges', amount: String(parseFloat(editingInvoice.additional_charges)) }]);
      } else {
        setAdditionalChargesList([createBlankAdditionalCharge()]);
      }

      const parsedEditRoundOff = parseFloat(editingInvoice.round_off);
      setRoundOff(!Number.isNaN(parsedEditRoundOff) && parsedEditRoundOff !== 0 ? String(parsedEditRoundOff) : '');
      setLockGrandTotal(false);
      setTargetGrandTotal('');
      baselineItemsRef.current = null;

      const matchedComp = (editingInvoice.company_id
        ? companyOptions.find(c => Number(c.id) === Number(editingInvoice.company_id))
        : null) || (editingInvoice.company_name
        ? companyOptions.find(c => String(c.company_name || '').trim().toLowerCase() === String(editingInvoice.company_name || '').trim().toLowerCase())
        : null) || defaultCompanyObj;

      setSelectedCompanyId(matchedComp?.id ? String(matchedComp.id) : (editingInvoice.company_id ? String(editingInvoice.company_id) : ''));

      setBankName(editingInvoice.bank_name || matchedComp?.bank_name || '');
      setBankAccount(editingInvoice.bank_account_no || matchedComp?.bank_account_no || '');
      setBankIfsc(editingInvoice.bank_ifsc || matchedComp?.bank_ifsc_code || '');
      setBankBranch(editingInvoice.bank_branch || matchedComp?.bank_branch || '');
      setBankHolder(editingInvoice.bank_account_holder || matchedComp?.bank_account_holder || matchedComp?.company_name || '');
      setBankUpi(editingInvoice.bank_upi_id || matchedComp?.bank_upi_id || '');
      setNotes(editingInvoice.notes || '');
      setTermsList(parseTermsList(editingInvoice.terms));
    } else {
      // New document
      const currentDocType = initialDocType || 'invoice';
      const todayDate = new Date().toISOString().split('T')[0];
      setSelectedCompanyId(defaultCompanyObj?.id ? String(defaultCompanyObj.id) : '');
      setDocType(currentDocType);
      setBillType('gst');
      setIssueDate(todayDate);
      setStatus(currentDocType === 'quotation' ? 'draft' : 'unpaid');
      setClientName('');
      setClientCompany('');
      setClientPhone('');
      setClientEmail('');
      setClientAddress('');
      setClientCity('');
      setClientState('');
      setClientPincode('');
      setClientGstin('');

      setServiceItems([createBlankItem('service')]);
      setProductItems([]);

      setTaxType('cgst_sgst');
      setCgstRate('');
      setSgstRate('');
      setIgstRate('');
      setDiscountType('flat');
      setDiscountValue(0);
      setAdditionalChargesList([createBlankAdditionalCharge()]);
      setRoundOff('');
      setLockGrandTotal(false);
      setTargetGrandTotal('');
      baselineItemsRef.current = null;

      // Selected Company defaults
      setBankName(defaultCompanyObj?.bank_name || '');
      setBankAccount(defaultCompanyObj?.bank_account_no || '');
      setBankIfsc(defaultCompanyObj?.bank_ifsc_code || '');
      setBankBranch(defaultCompanyObj?.bank_branch || '');
      setBankHolder(defaultCompanyObj?.bank_account_holder || defaultCompanyObj?.company_name || '');
      setBankUpi(defaultCompanyObj?.bank_upi_id || '');
      setNotes(currentDocType === 'quotation' ? 'Quotation valid for 30 calendar days from issue date.' : '');
      setTermsList(['']);

      const nextNum = await fetchNextDocumentNumber(currentDocType, todayDate, defaultCompanyObj?.id);
      setDocNumber(nextNum);
    }
  };

  // Switch doc type on toggle (assigns sequential number when converting between Quotation and Invoice)
  const handleDocTypeChange = async (newType) => {
    setDocType(newType);
    const activeCompId = selectedCompanyId || selectedCompanyObj?.id || defaultCompanyObj?.id;
    if (!editingInvoice) {
      const nextNum = await fetchNextDocumentNumber(newType, issueDate, activeCompId);
      setDocNumber(nextNum);
      setStatus(newType === 'quotation' ? 'draft' : 'unpaid');
    } else if (newType !== editingInvoice.doc_type) {
      const nextNum = await fetchNextDocumentNumber(newType, issueDate, activeCompId);
      setDocNumber(nextNum);
      if (newType === 'invoice') {
        if (['draft', 'sent', 'accepted', 'declined'].includes(status)) {
          setStatus('unpaid');
        }
        setNotes(prev => String(prev || '').replace(/Quotation valid for[^.\n]*\.?/gi, '').trim());
      } else if (['unpaid', 'paid', 'cancelled'].includes(status)) {
        setStatus('draft');
      }
    } else {
      setDocNumber(editingInvoice.doc_number || '');
      setStatus(editingInvoice.status || (newType === 'quotation' ? 'draft' : 'unpaid'));
    }
  };

  // Update issue date and refresh sequential FY number if FY changes on new document
  const handleIssueDateChange = async (newDate) => {
    const prevFy = getIndianFinancialYear(issueDate);
    const nextFy = getIndianFinancialYear(newDate);
    setIssueDate(newDate);
    if (!editingInvoice && prevFy !== nextFy) {
      const activeCompId = selectedCompanyId || selectedCompanyObj?.id || defaultCompanyObj?.id;
      const nextNum = await fetchNextDocumentNumber(docType, newDate, activeCompId);
      setDocNumber(nextNum);
    }
  };

  // Unified Service & Product item management
  const updateSectionItems = (section, updater) => {
    if (section === 'product') {
      setProductItems(updater);
    } else {
      setServiceItems(updater);
    }
  };

  // Builds source items merging preserved baseline rates with live titles/quantities/metadata
  const getReverseSourceItems = () => {
    if (!baselineItemsRef.current) {
      baselineItemsRef.current = {
        serviceItems: serviceItems.map(it => ({ ...it })),
        productItems: productItems.map(it => ({ ...it }))
      };
    }
    const baseSvcMap = new Map((baselineItemsRef.current.serviceItems || []).map(it => [it.id, it]));
    const baseProdMap = new Map((baselineItemsRef.current.productItems || []).map(it => [it.id, it]));

    return {
      srcServices: serviceItems.map((it) => {
        const base = baseSvcMap.get(it.id);
        return base ? { ...it, rate: base.rate, amount: base.amount } : it;
      }),
      srcProducts: productItems.map((it) => {
        const base = baseProdMap.get(it.id);
        return base ? { ...it, rate: base.rate, amount: base.amount } : it;
      })
    };
  };

  // Syncs line items and roundOff when Target Grand Total mode is active
  const applyTargetGrandTotalSync = (goalRaw, overrides = {}) => {
    const cleaned = String(goalRaw ?? '').replace(/,/g, '').trim();
    if (cleaned === '') return;
    const goalNum = parseNum(cleaned, NaN);
    if (Number.isNaN(goalNum) || goalNum < 0) return;

    const nextChargesList = overrides.additionalChargesList ?? additionalChargesList;
    const extraTotal = round2(
      nextChargesList.reduce((s, ch) => s + Math.max(0, parseNum(ch?.amount, 0)), 0)
    );

    const { srcServices, srcProducts } = getReverseSourceItems();

    const res = computeReverseGrandTotal({
      targetGrandTotal: goalNum,
      billType: overrides.billType ?? billType,
      taxType: overrides.taxType ?? taxType,
      cgstRate: overrides.cgstRate ?? cgstRate,
      sgstRate: overrides.sgstRate ?? sgstRate,
      igstRate: overrides.igstRate ?? igstRate,
      discountType: overrides.discountType ?? discountType,
      discountValue: overrides.discountValue ?? discountValue,
      additionalChargesTotal: extraTotal,
      serviceItems: srcServices,
      productItems: srcProducts
    });

    setServiceItems(res.serviceItems);
    setProductItems(res.productItems);
    setRoundOff(res.roundOff);
  };

  const handleGrandTotalInputChange = (val) => {
    setTargetGrandTotal(val);
    if (String(val).trim() === '') {
      // Keep baselineItemsRef intact while typing so backspacing -> retyping preserves weights
      return;
    }
    const parsed = parseNum(val, NaN);
    if (!Number.isNaN(parsed) && parsed >= 0) {
      setLockGrandTotal(true);
      applyTargetGrandTotalSync(val);
    }
  };

  const handleBillTypeChange = (nextBillType) => {
    setBillType(nextBillType);
    if (lockGrandTotal && targetGrandTotal !== '') {
      applyTargetGrandTotalSync(targetGrandTotal, { billType: nextBillType });
    }
  };

  const handleTaxTypeChange = (nextTaxType) => {
    setTaxType(nextTaxType);
    if (nextTaxType === 'igst' && (!igstRate || parseNum(igstRate, 0) === 0)) {
      const combined = round2(parseNum(cgstRate, 0) + parseNum(sgstRate, 0));
      if (combined > 0) {
        setIgstRate(String(combined));
        if (lockGrandTotal && targetGrandTotal !== '') {
          applyTargetGrandTotalSync(targetGrandTotal, { taxType: nextTaxType, igstRate: String(combined) });
        }
        return;
      }
    } else if (nextTaxType === 'cgst_sgst' && parseNum(cgstRate, 0) === 0 && parseNum(sgstRate, 0) === 0) {
      const total = parseNum(igstRate, 0);
      if (total > 0) {
        const half = String(round2(total / 2));
        setCgstRate(half);
        setSgstRate(half);
        if (lockGrandTotal && targetGrandTotal !== '') {
          applyTargetGrandTotalSync(targetGrandTotal, { taxType: nextTaxType, cgstRate: half, sgstRate: half });
        }
        return;
      }
    }
    if (lockGrandTotal && targetGrandTotal !== '') {
      applyTargetGrandTotalSync(targetGrandTotal, { taxType: nextTaxType });
    }
  };

  const handleTotalGstRateSelect = (totalGstVal) => {
    const cleanNum = Math.max(0, round2(parseNum(totalGstVal, 0)));
    if (taxType === 'igst') {
      const nextIgst = String(cleanNum);
      setIgstRate(nextIgst);
      if (lockGrandTotal && targetGrandTotal !== '') {
        applyTargetGrandTotalSync(targetGrandTotal, { igstRate: nextIgst });
      }
    } else {
      const half = String(round2(cleanNum / 2));
      setCgstRate(half);
      setSgstRate(half);
      if (lockGrandTotal && targetGrandTotal !== '') {
        applyTargetGrandTotalSync(targetGrandTotal, { cgstRate: half, sgstRate: half });
      }
    }
  };

  const handleIndividualTaxRateChange = (which, val) => {
    if (which === 'cgst') setCgstRate(val);
    else if (which === 'sgst') setSgstRate(val);
    else setIgstRate(val);

    if (lockGrandTotal && targetGrandTotal !== '') {
      const overrides =
        which === 'cgst'
          ? { cgstRate: val }
          : which === 'sgst'
            ? { sgstRate: val }
            : { igstRate: val };
      applyTargetGrandTotalSync(targetGrandTotal, overrides);
    }
  };

  const handleItemChange = (section, index, field, value) => {
    if (field === 'rate' || (section === 'product' && field === 'qty')) {
      baselineItemsRef.current = null;
      if (lockGrandTotal) {
        setLockGrandTotal(false);
        setTargetGrandTotal('');
      }
    }
    updateSectionItems(section, prev => {
      const updated = [...prev];
      const item = { ...updated[index], [field]: value };

      if (section === 'service') {
        // Auto-assign Website Development (998314) & Digital Marketing / Social Media (998313) SAC codes
        if (field === 'service_title') {
          const autoSac = resolveServiceSacCode({ ...item, item_type: 'service', sac_code: '' });
          if (autoSac) {
            item.sac_code = autoSac;
          }
        }
        // Service amount is strictly manual — changing QNT or Tenure must never alter entered amount
        if (field === 'rate') {
          const manual = Math.max(0, parseNum(value, 0));
          item.amount = round2(manual);
        }
      } else {
        if (field === 'service_title' || field === 'description') {
          const curSac = String(item.sac_code || '').trim();
          if (!curSac || /^9983/i.test(curSac) || /^(4820|4910)(,\s*(4820|4910))?$/.test(curSac)) {
            const autoHsn = resolveServiceSacCode({ ...item, item_type: 'product', sac_code: '' });
            if (autoHsn) {
              item.sac_code = autoHsn;
            }
          }
        }
        if (field === 'qty' || field === 'rate') {
          const q = Math.max(0, parseNum(field === 'qty' ? value : item.qty, 0));
          const r = Math.max(0, parseNum(field === 'rate' ? value : item.rate, 0));
          item.amount = round2(q * r);
        }
      }

      updated[index] = item;
      return updated;
    });
  };

  const handleProductSelectChange = (index, selectedValue) => {
    setProductItems(prev => prev.map((it, i) => {
      if (i !== index) return it;
      if (selectedValue === '__custom__') {
        const wasPreset = PRODUCT_PRESET_OPTIONS.includes(it.service_title);
        const curSac = String(it.sac_code || '').trim();
        return {
          ...it,
          is_custom: true,
          service_title: wasPreset ? '' : (it.service_title || ''),
          sac_code: wasPreset && /^(4820|4910)$/.test(curSac) ? '' : (it.sac_code || '')
        };
      }
      const autoHsn = resolveServiceSacCode({
        item_type: 'product',
        service_title: selectedValue,
        description: it.description || '',
        sac_code: ''
      });
      return {
        ...it,
        is_custom: false,
        service_title: selectedValue,
        sac_code: autoHsn || it.sac_code || ''
      };
    }));
  };

  const addSectionItem = (section) => {
    baselineItemsRef.current = null;
    updateSectionItems(section, prev => [...prev, createBlankItem(section)]);
  };

  const removeSectionItem = (section, index) => {
    baselineItemsRef.current = null;
    updateSectionItems(section, prev => prev.filter((_, i) => i !== index));
  };

  // Editable Terms & Conditions handlers
  const handleTermChange = (index, value) => {
    setTermsList(prev => prev.map((t, i) => (i === index ? value : t)));
  };

  const addTerm = () => {
    setTermsList(prev => [...prev, '']);
  };

  const removeTerm = (index) => {
    setTermsList(prev => prev.filter((_, i) => i !== index));
  };

  // Additional Charges handlers
  const handleAdditionalChargeChange = (index, field, value) => {
    const nextList = additionalChargesList.map((ch, i) => (i === index ? { ...ch, [field]: value } : ch));
    setAdditionalChargesList(nextList);
    if (field === 'amount' && lockGrandTotal && targetGrandTotal !== '') {
      applyTargetGrandTotalSync(targetGrandTotal, { additionalChargesList: nextList });
    }
  };

  const addAdditionalChargeRow = () => {
    setAdditionalChargesList(prev => [...prev, createBlankAdditionalCharge()]);
  };

  const removeAdditionalChargeRow = (index) => {
    const nextList = additionalChargesList.length <= 1
      ? [createBlankAdditionalCharge()]
      : additionalChargesList.filter((_, i) => i !== index);
    setAdditionalChargesList(nextList);
    if (lockGrandTotal && targetGrandTotal !== '') {
      applyTargetGrandTotalSync(targetGrandTotal, { additionalChargesList: nextList });
    }
  };

  const allLineItems = [...serviceItems, ...productItems];

  // Financial calculations
  const subtotal = round2(
    allLineItems.reduce((sum, item) => {
      const r = Math.max(0, parseNum(item.rate, 0));
      if (String(item.item_type || '').toLowerCase() === 'product') {
        const q = Math.max(0, parseNum(item.qty, 0));
        return sum + round2(q * r);
      }
      return sum + round2(r);
    }, 0)
  );

  let discountAmount = 0;
  if (subtotal > 0) {
    if (discountType === 'percent') {
      discountAmount = round2((subtotal * Math.max(0, parseNum(discountValue, 0))) / 100);
      discountAmount = Math.min(subtotal, discountAmount);
    } else {
      discountAmount = round2(Math.min(subtotal, Math.max(0, parseNum(discountValue, 0))));
    }
  }

  const taxableAmount = round2(Math.max(0, subtotal - discountAmount));

  const effectiveCgstRate = Math.max(0, parseNum(cgstRate, 0));
  const effectiveSgstRate = Math.max(0, parseNum(sgstRate, 0));
  const effectiveIgstRate = Math.max(0, parseNum(igstRate, 0));
  const effectiveGstRate = taxType === 'igst'
    ? round2(effectiveIgstRate)
    : round2(effectiveCgstRate + effectiveSgstRate);

  let cgst = 0;
  let sgst = 0;
  let igst = 0;
  let totalTax = 0;

  if (billType === 'gst' && taxableAmount > 0) {
    if (taxType === 'igst') {
      igst = round2((taxableAmount * effectiveIgstRate) / 100);
      totalTax = igst;
    } else {
      cgst = round2((taxableAmount * effectiveCgstRate) / 100);
      sgst = round2((taxableAmount * effectiveSgstRate) / 100);
      totalTax = round2(cgst + sgst);
    }
  }

  const validAdditionalCharges = additionalChargesList
    .map((ch, idx) => ({
      id: ch.id || `charge-${idx + 1}`,
      label: String(ch.label || '').trim(),
      amount: round2(Math.max(0, parseNum(ch.amount, 0)))
    }))
    .filter(ch => ch.amount > 0);
  const additionalChargesTotal = round2(
    validAdditionalCharges.reduce((sum, ch) => sum + ch.amount, 0)
  );

  const effectiveRoundOff = round2(parseNum(roundOff, 0));
  const grandTotal = round2(Math.max(0, taxableAmount + totalTax + additionalChargesTotal + effectiveRoundOff));

  // Form submit
  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!clientName.trim() || !clientPhone.trim()) {
      showToast?.('Please provide Customer Name and Contact Number.', 'error');
      return;
    }

    const missingTitleWithPrice = allLineItems.some(
      it => (!it.service_title || !String(it.service_title).trim()) && (parseFloat(it.rate) > 0 || (it.description && it.description.trim()))
    );
    if (missingTitleWithPrice) {
      showToast?.('Please enter a name for each service or product with a price or description.', 'error');
      return;
    }

    const normalizeValidItems = (list, itemType) =>
      list
        .filter(it => it.service_title && String(it.service_title).trim() !== '')
        .map((it) => {
          if (itemType === 'service') {
            const metricType = it.metric_type === 'tenure' ? 'tenure' : 'qnt';
            const manualAmount = round2(Math.max(0, parseFloat(it.rate) || 0));
            return {
              ...it,
              item_type: 'service',
              service_title: String(it.service_title).trim(),
              sac_code: resolveServiceSacCode({ ...it, item_type: 'service' }),
              metric_type: metricType,
              qty: it.qty !== undefined && it.qty !== null ? String(it.qty).trim() : '',
              tenure: metricType === 'tenure' ? String(it.tenure || '').trim() : '',
              rate: manualAmount,
              amount: manualAmount
            };
          }
          const { is_custom, ...cleanItem } = it;
          const qty = (it.qty !== undefined && it.qty !== null && String(it.qty).trim() !== '')
            ? Math.max(0, parseNum(it.qty, 0))
            : 1;
          const rate = Math.max(0, parseNum(it.rate, 0));
          return {
            ...cleanItem,
            item_type: itemType,
            service_title: String(it.service_title).trim(),
            sac_code: resolveServiceSacCode({ ...it, item_type: itemType }),
            qty,
            rate,
            amount: round2(qty * rate)
          };
        });

    const validItems = [
      ...normalizeValidItems(serviceItems, 'service'),
      ...normalizeValidItems(productItems, 'product')
    ];

    if (validItems.length === 0 && additionalChargesTotal <= 0) {
      showToast?.('Please add at least one service, product, or additional charge.', 'error');
      return;
    }
    if (subtotal <= 0 && additionalChargesTotal <= 0) {
      showToast?.('Please enter a valid service/product price or additional charge amount.', 'error');
      return;
    }

    const serializedTerms = termsList
      .map(t => String(t || '').trim())
      .filter(Boolean)
      .join('\n');

    try {
      setSaving(true);

      const companySnapshotFields = selectedCompanyObj ? {
        company_id: selectedCompanyObj.id,
        company_name: selectedCompanyObj.company_name || '',
        company_tagline: selectedCompanyObj.tagline || '',
        company_address: selectedCompanyObj.registered_address || selectedCompanyObj.address || '',
        company_registered_address: selectedCompanyObj.registered_address || selectedCompanyObj.address || '',
        company_corporate_address: selectedCompanyObj.corporate_address || '',
        company_phone: selectedCompanyObj.phone || selectedCompanyObj.mobile_number || '',
        company_email: selectedCompanyObj.email || '',
        company_gstin: selectedCompanyObj.gst_number || '',
        company_logo: selectedCompanyObj.logo_url || '',
        company_stamp: selectedCompanyObj.stamp_url || '',
        company_signature: selectedCompanyObj.signature_url || '',
        currency_symbol: selectedCompanyObj.currency_symbol || '₹'
      } : {};

      const payload = {
        ...companySnapshotFields,
        doc_type: docType,
        bill_type: billType,
        doc_number: docNumber,
        issue_date: issueDate,
        due_date: null,
        status,
        client_name: formatCustomerNameWithMr(clientName),
        client_company: clientCompany,
        client_phone: clientPhone,
        client_email: clientEmail,
        client_address: clientAddress,
        client_city: clientCity,
        client_state: clientState,
        client_pincode: clientPincode,
        client_gstin: clientGstin,
        items: validItems,
        tax_type: billType === 'gst' ? taxType : 'none',
        gst_rate: billType === 'gst' ? effectiveGstRate : 0,
        cgst_rate: billType === 'gst' && taxType === 'cgst_sgst' ? effectiveCgstRate : 0,
        sgst_rate: billType === 'gst' && taxType === 'cgst_sgst' ? effectiveSgstRate : 0,
        igst_rate: billType === 'gst' && taxType === 'igst' ? effectiveIgstRate : 0,
        discount_rate: discountType === 'percent' ? parseFloat(discountValue) || 0 : 0,
        discount_amount: discountAmount,
        additional_charges: additionalChargesTotal,
        additional_charges_details: validAdditionalCharges,
        round_off: effectiveRoundOff,
        lock_grand_total: lockGrandTotal,
        target_grand_total: lockGrandTotal ? parseNum(targetGrandTotal, grandTotal) : undefined,
        subtotal,
        cgst_amount: cgst,
        sgst_amount: sgst,
        igst_amount: igst,
        total_tax: totalTax,
        grand_total: grandTotal,
        bank_name: bankName,
        bank_account_no: bankAccount,
        bank_ifsc: bankIfsc,
        bank_branch: bankBranch,
        bank_account_holder: bankHolder,
        bank_upi_id: bankUpi,
        notes,
        terms: serializedTerms,
        tenure_type: '',
        tenure_details: []
      };

      let result;
      if (editingInvoice?.id) {
        result = await invoiceService.updateDocument(editingInvoice.id, payload);
        const updateMsg = result?._updateMessage || `${docType === 'quotation' ? 'Quotation' : 'Invoice'} updated successfully.`;
        showToast?.(updateMsg, 'success');
      } else {
        result = await invoiceService.createDocument(payload);
        showToast?.(`${docType === 'quotation' ? 'Quotation' : 'Invoice'} created successfully.`, 'success');
      }

      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('workpulse:billing_updated', { detail: result }));
      }
      if (onSaved) onSaved(result);
      onClose();
    } catch (err) {
      showToast?.(err.message || 'Failed to save billing document', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal-box large"
        onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: '960px', maxHeight: '92vh', display: 'flex', flexDirection: 'column' }}
      >
        <div className="modal-header" style={{ padding: '16px 24px' }}>
          <div>
            <h2 style={{ fontSize: '18px', margin: 0 }}>
              {editingInvoice ? `Edit ${docType === 'quotation' ? 'Quotation' : 'Invoice'}` : `Create New ${docType === 'quotation' ? 'Quotation' : 'Invoice'}`}
            </h2>
            <p style={{ margin: '3px 0 0 0', fontSize: '12px', color: 'var(--text-secondary)' }}>
              Tailored for IT Software, App Development, UI/UX, SEO, and Technical Services
            </p>
          </div>
          <button className="icon-btn" onClick={onClose} title="Close">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden' }}>
          <div className="modal-body" style={{ padding: '20px 24px', overflowY: 'auto', flex: 1 }}>
            {/* Top Selector: Document Type & Bill Type Bar */}
            <div
              className="invoice-grid-2"
              style={{
                gap: '16px',
                padding: '16px',
                backgroundColor: '#f8fafc',
                borderRadius: '8px',
                border: '1px solid var(--border-light)',
                marginBottom: '20px'
              }}
            >
              {/* Document Type Selector */}
              <div>
                <label className="form-label" style={{ fontWeight: 700, marginBottom: '6px' }}>
                  Document Type
                </label>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className={`btn btn-sm ${docType === 'invoice' ? 'btn-primary' : 'btn-outline'}`}
                    style={{ flex: 1 }}
                    onClick={() => handleDocTypeChange('invoice')}
                  >
                    <FileText size={14} />
                    Invoice / Bill
                  </button>
                  <button
                    type="button"
                    className={`btn btn-sm ${docType === 'quotation' ? 'btn-primary' : 'btn-outline'}`}
                    style={{ flex: 1 }}
                    onClick={() => handleDocTypeChange('quotation')}
                  >
                    <FileText size={14} />
                    Quotation / Estimate
                  </button>
                </div>
              </div>

              {/* Bill Type Selector: GST vs Non-GST */}
              <div>
                <label className="form-label" style={{ fontWeight: 700, marginBottom: '6px' }}>
                  Taxation Type
                </label>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    type="button"
                    className={`btn btn-sm ${billType === 'gst' ? 'btn-primary' : 'btn-outline'}`}
                    style={{
                      flex: 1,
                      backgroundColor: billType === 'gst' ? '#1e40af' : '',
                      borderColor: billType === 'gst' ? '#1e40af' : ''
                    }}
                    onClick={() => handleBillTypeChange('gst')}
                  >
                    <CheckCircle size={14} />
                    1. GST Invoice
                  </button>
                  <button
                    type="button"
                    className={`btn btn-sm ${billType === 'non_gst' ? 'btn-primary' : 'btn-outline'}`}
                    style={{
                      flex: 1,
                      backgroundColor: billType === 'non_gst' ? '#047857' : '',
                      borderColor: billType === 'non_gst' ? '#047857' : ''
                    }}
                    onClick={() => handleBillTypeChange('non_gst')}
                  >
                    <CheckCircle size={14} />
                    2. Non-GST Invoice
                  </button>
                </div>
              </div>
            </div>

            {/* Issuing Company Selector */}
            {companyOptions.length > 0 && (
              <div
                style={{
                  padding: '14px 16px',
                  backgroundColor: '#f8fafc',
                  borderRadius: '8px',
                  border: '1px solid var(--border-light)',
                  marginBottom: '20px',
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 260px), 1fr))',
                  gap: '14px',
                  alignItems: 'center'
                }}
              >
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Building size={14} style={{ color: 'var(--color-primary)' }} />
                    Issuing Company <span className="req">*</span>
                  </label>
                  <select
                    className="form-select"
                    value={selectedCompanyId || (selectedCompanyObj?.id ? String(selectedCompanyObj.id) : '')}
                    onChange={(e) => handleCompanyChange(e.target.value)}
                    required
                  >
                    {companyOptions.map((c) => (
                      <option key={c.id} value={String(c.id)}>
                        {c.company_name}
                        {Number(c.is_default) === 1 ? ' (Default)' : ''}
                        {c.gst_number ? ` — GSTIN: ${c.gst_number}` : ''}
                      </option>
                    ))}
                  </select>
                </div>

                {selectedCompanyObj && (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '12px',
                      padding: '10px 12px',
                      backgroundColor: '#ffffff',
                      border: '1px solid var(--border-color)',
                      borderRadius: '8px'
                    }}
                  >
                    {selectedCompanyObj.logo_url ? (
                      <img
                        src={selectedCompanyObj.logo_url}
                        alt={selectedCompanyObj.company_name}
                        style={{ maxHeight: '38px', maxWidth: '72px', objectFit: 'contain', flexShrink: 0 }}
                      />
                    ) : (
                      <div style={{ width: '36px', height: '36px', borderRadius: '6px', backgroundColor: '#eff6ff', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--color-primary)', flexShrink: 0 }}>
                        <Building size={18} />
                      </div>
                    )}
                    <div style={{ fontSize: '11.5px', lineHeight: 1.4, minWidth: 0 }}>
                      <div style={{ fontWeight: 700, color: 'var(--text-main)' }}>
                        {selectedCompanyObj.company_name}
                      </div>
                      <div style={{ color: 'var(--text-secondary)', wordBreak: 'break-word' }}>
                        {selectedCompanyObj.registered_address || selectedCompanyObj.address || 'No address set'}
                      </div>
                      {(selectedCompanyObj.gst_number || selectedCompanyObj.phone || selectedCompanyObj.mobile_number) && (
                        <div style={{ color: 'var(--text-muted)', marginTop: '2px' }}>
                          {selectedCompanyObj.gst_number ? `GSTIN: ${selectedCompanyObj.gst_number}` : ''}
                          {selectedCompanyObj.gst_number && (selectedCompanyObj.phone || selectedCompanyObj.mobile_number) ? ' • ' : ''}
                          {selectedCompanyObj.phone || selectedCompanyObj.mobile_number || ''}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Document Metadata Row */}
            <div className="invoice-grid-3" style={{ marginBottom: '20px' }}>
              <div className="form-group">
                <label className="form-label">
                  {docType === 'quotation' ? 'Quote #' : 'Invoice #'} <span className="req">*</span>
                </label>
                <input
                  type="text"
                  className="form-control"
                  value={docNumber}
                  onChange={(e) => setDocNumber(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Issue Date <span className="req">*</span></label>
                <input
                  type="date"
                  className="form-control"
                  value={issueDate}
                  onChange={(e) => handleIssueDateChange(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Status</label>
                <select
                  className="form-control"
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                >
                  {docType === 'quotation' ? (
                    <>
                      <option value="draft">Draft</option>
                      <option value="sent">Sent</option>
                      <option value="accepted">Accepted</option>
                      <option value="declined">Declined</option>
                    </>
                  ) : (
                    <>
                      <option value="draft">Draft</option>
                      <option value="unpaid">Unpaid</option>
                      <option value="paid">Paid</option>
                      <option value="cancelled">Cancelled</option>
                    </>
                  )}
                </select>
              </div>
            </div>

            {/* Customer Details Box */}
            <div
              style={{
                border: '1px solid var(--border-light)',
                borderRadius: '8px',
                padding: '16px',
                marginBottom: '20px',
                backgroundColor: '#ffffff'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px' }}>
                <User size={16} style={{ color: 'var(--color-primary)' }} />
                <h3 style={{ fontSize: '14px', fontWeight: 700, margin: 0 }}>Customer & Client Details</h3>
              </div>

              <div className="invoice-grid-2" style={{ marginBottom: '12px' }}>
                <div className="form-group">
                  <label className="form-label">Client / Contact Name <span className="req">*</span></label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="e.g. Rajesh Mehta"
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Customer Company Name</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="e.g. Nexus FinTech Solutions Pvt Ltd"
                    value={clientCompany}
                    onChange={(e) => setClientCompany(e.target.value)}
                  />
                </div>
              </div>

              <div className="invoice-grid-2" style={{ marginBottom: '12px' }}>
                <div className="form-group">
                  <label className="form-label">Contact Number <span className="req">*</span></label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="e.g. +91 98765 43210"
                    value={clientPhone}
                    onChange={(e) => setClientPhone(e.target.value)}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Email Address</label>
                  <input
                    type="email"
                    className="form-control"
                    placeholder="e.g. accounts@nexusfintech.io"
                    value={clientEmail}
                    onChange={(e) => setClientEmail(e.target.value)}
                  />
                </div>
              </div>

              <div className="form-group" style={{ marginBottom: '12px' }}>
                <label className="form-label">Billing Address</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="e.g. Plot 12, Whitefield EPIP Industrial Zone"
                  value={clientAddress}
                  onChange={(e) => setClientAddress(e.target.value)}
                />
              </div>

              <div className="invoice-grid-4">
                <div className="form-group">
                  <label className="form-label">City</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Bengaluru"
                    value={clientCity}
                    onChange={(e) => setClientCity(e.target.value)}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">State</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Karnataka"
                    value={clientState}
                    onChange={(e) => setClientState(e.target.value)}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">PIN Code</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="560066"
                    value={clientPincode}
                    onChange={(e) => setClientPincode(e.target.value)}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">
                    Client GSTIN (Optional)
                  </label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="29AABCN8291M1Z8"
                    value={clientGstin}
                    onChange={(e) => setClientGstin(e.target.value)}
                  />
                </div>
              </div>
            </div>

            {/* Service Line Items (with per-service QNT/Tenure & manual Amount) & Product Line Items */}
            <datalist id="service-tenure-presets">
              <option value="1 Month" />
              <option value="3 Months" />
              <option value="6 Months" />
              <option value="12 Months" />
            </datalist>
            {[
              {
                section: 'service',
                title: 'Services',
                Icon: Building,
                itemsList: serviceItems,
                addLabel: 'Add Service',
                emptyMessage: (
                  <>
                    No services added. Click <strong>+ Add Service</strong> above to enter a service.
                  </>
                ),
                nameLabel: 'Service Name',
                namePlaceholder: 'Enter service name',
                codeLabel: 'SAC Code',
                codePlaceholder: 'SAC Code',
                unitPlaceholder: 'Project / Month',
                defaultUnit: 'Project',
                qtyLabel: 'QNT / Tenure',
                priceLabel: 'Service Amount (₹)',
                descPlaceholder: 'Service description / scope details (optional)',
                removeTitle: 'Remove service'
              },
              {
                section: 'product',
                title: 'Products',
                Icon: Package,
                itemsList: productItems,
                addLabel: 'Add Product',
                emptyMessage: (
                  <>
                    No products added. Click <strong>+ Add Product</strong> above to enter a product.
                  </>
                ),
                nameLabel: 'Product Name',
                namePlaceholder: 'Enter product name',
                codeLabel: 'HSN / SAC Code',
                codePlaceholder: 'HSN / SAC Code',
                unitPlaceholder: 'Unit / License',
                defaultUnit: 'Unit',
                qtyLabel: 'Qty',
                priceLabel: 'Unit Price (₹)',
                descPlaceholder: 'Product specifications / details (optional)',
                removeTitle: 'Remove product'
              }
            ].map((cfg) => {
              const SectionIcon = cfg.Icon;
              const isServiceSection = cfg.section === 'service';
              return (
                <div
                  key={cfg.section}
                  style={{
                    border: '1px solid var(--border-light)',
                    borderRadius: '8px',
                    padding: '16px',
                    marginBottom: '20px',
                    backgroundColor: '#ffffff'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <SectionIcon size={16} style={{ color: 'var(--color-primary)' }} />
                      <h3 style={{ fontSize: '14px', fontWeight: 700, margin: 0 }}>{cfg.title}</h3>
                    </div>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => addSectionItem(cfg.section)}
                    >
                      <Plus size={14} />
                      {cfg.addLabel}
                    </button>
                  </div>

                  {cfg.itemsList.length === 0 ? (
                    <div
                      style={{
                        padding: '20px',
                        borderRadius: '6px',
                        backgroundColor: '#f8fafc',
                        border: '1px dashed #cbd5e1',
                        textAlign: 'center',
                        color: 'var(--text-secondary)',
                        fontSize: '13px'
                      }}
                    >
                      {cfg.emptyMessage}
                    </div>
                  ) : (
                    cfg.itemsList.map((item, idx) => {
                      const metricType = item.metric_type === 'tenure' ? 'tenure' : 'qnt';
                      return (
                        <div
                          key={item.id || idx}
                          style={{
                            padding: '12px',
                            borderRadius: '6px',
                            backgroundColor: '#f8fafc',
                            border: '1px solid #e2e8f0',
                            marginBottom: '10px'
                          }}
                        >
                          <div
                            className={`invoice-item-grid ${isServiceSection ? 'is-service' : 'is-product'}`}
                          >
                            <div>
                              <label className="form-label" style={{ fontSize: '11px', marginBottom: '2px' }}>
                                {cfg.nameLabel}
                              </label>
                              {isServiceSection ? (
                                <input
                                  type="text"
                                  className="form-control form-control-sm"
                                  placeholder={cfg.namePlaceholder}
                                  value={item.service_title || ''}
                                  onChange={(e) => handleItemChange(cfg.section, idx, 'service_title', e.target.value)}
                                  style={{ fontWeight: 600 }}
                                />
                              ) : (() => {
                                const isPresetSelected = PRODUCT_PRESET_OPTIONS.includes(item.service_title);
                                const selectVal = item.is_custom
                                  ? '__custom__'
                                  : (isPresetSelected ? item.service_title : '');
                                return (
                                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                    <select
                                      className="form-control form-control-sm"
                                      value={selectVal}
                                      onChange={(e) => handleProductSelectChange(idx, e.target.value)}
                                      style={{ fontWeight: 600 }}
                                    >
                                      <option value="">-- Select Product --</option>
                                      {PRODUCT_PRESET_OPTIONS.map((productTitle) => (
                                        <option key={productTitle} value={productTitle}>
                                          {productTitle}
                                        </option>
                                      ))}
                                      <option value="__custom__">+ Custom Product (Type Manually)</option>
                                    </select>
                                    {item.is_custom && (
                                      <input
                                        type="text"
                                        className="form-control form-control-sm"
                                        placeholder="Enter custom product name"
                                        value={item.service_title || ''}
                                        onChange={(e) => handleItemChange('product', idx, 'service_title', e.target.value)}
                                        style={{ fontWeight: 600 }}
                                      />
                                    )}
                                  </div>
                                );
                              })()}
                            </div>

                            {billType === 'gst' ? (
                              <div>
                                <label className="form-label" style={{ fontSize: '11px', marginBottom: '2px' }}>
                                  {cfg.codeLabel}
                                </label>
                                <input
                                  type="text"
                                  className="form-control form-control-sm"
                                  value={item.sac_code ?? ''}
                                  onChange={(e) => handleItemChange(cfg.section, idx, 'sac_code', e.target.value)}
                                  placeholder={cfg.codePlaceholder}
                                />
                              </div>
                            ) : (
                              <div>
                                <label className="form-label" style={{ fontSize: '11px', marginBottom: '2px' }}>
                                  Unit / Type
                                </label>
                                <input
                                  type="text"
                                  className="form-control form-control-sm"
                                  value={item.unit || cfg.defaultUnit}
                                  onChange={(e) => handleItemChange(cfg.section, idx, 'unit', e.target.value)}
                                  placeholder={cfg.unitPlaceholder}
                                />
                              </div>
                            )}

                            {isServiceSection ? (
                              <div>
                                <label className="form-label" style={{ fontSize: '11px', marginBottom: '4px', display: 'block' }}>
                                  Option (Select One)
                                </label>
                                <div style={{ display: 'flex', gap: '4px', marginBottom: '6px' }}>
                                  <button
                                    type="button"
                                    onClick={() => handleItemChange('service', idx, 'metric_type', 'qnt')}
                                    style={{
                                      flex: 1,
                                      padding: '4px 6px',
                                      fontSize: '11px',
                                      fontWeight: 700,
                                      borderRadius: '4px',
                                      cursor: 'pointer',
                                      border: `1px solid ${metricType === 'qnt' ? '#1e40af' : '#cbd5e1'}`,
                                      backgroundColor: metricType === 'qnt' ? '#1e40af' : '#ffffff',
                                      color: metricType === 'qnt' ? '#ffffff' : '#334155'
                                    }}
                                  >
                                    QNT
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleItemChange('service', idx, 'metric_type', 'tenure')}
                                    style={{
                                      flex: 1,
                                      padding: '4px 6px',
                                      fontSize: '11px',
                                      fontWeight: 700,
                                      borderRadius: '4px',
                                      cursor: 'pointer',
                                      border: `1px solid ${metricType === 'tenure' ? '#1e40af' : '#cbd5e1'}`,
                                      backgroundColor: metricType === 'tenure' ? '#1e40af' : '#ffffff',
                                      color: metricType === 'tenure' ? '#ffffff' : '#334155'
                                    }}
                                  >
                                    Tenure
                                  </button>
                                </div>
                                {metricType === 'tenure' ? (
                                  <input
                                    type="text"
                                    list="service-tenure-presets"
                                    className="form-control form-control-sm"
                                    placeholder="e.g. 3 Months"
                                    value={item.tenure ?? ''}
                                    onChange={(e) => handleItemChange('service', idx, 'tenure', e.target.value)}
                                  />
                                ) : (
                                  <input
                                    type="number"
                                    min="0"
                                    step="any"
                                    className="form-control form-control-sm"
                                    placeholder="Enter QNT"
                                    value={item.qty ?? ''}
                                    onChange={(e) => handleItemChange('service', idx, 'qty', e.target.value)}
                                  />
                                )}
                              </div>
                            ) : (
                              <div>
                                <label className="form-label" style={{ fontSize: '11px', marginBottom: '2px' }}>
                                  {cfg.qtyLabel}
                                </label>
                                <input
                                  type="number"
                                  min="0"
                                  step="any"
                                  className="form-control form-control-sm"
                                  value={item.qty}
                                  onChange={(e) => handleItemChange(cfg.section, idx, 'qty', e.target.value)}
                                />
                              </div>
                            )}

                            <div>
                              <label className="form-label" style={{ fontSize: '11px', marginBottom: '2px' }}>
                                {cfg.priceLabel}
                              </label>
                              <input
                                type="number"
                                min="0"
                                step="any"
                                placeholder="0.00"
                                className="form-control form-control-sm"
                                value={item.rate}
                                onChange={(e) => handleItemChange(cfg.section, idx, 'rate', e.target.value)}
                              />
                            </div>

                            {!isServiceSection && (
                              <div>
                                <label className="form-label" style={{ fontSize: '11px', marginBottom: '2px' }}>
                                  Line Total
                                </label>
                                <div
                                  className="form-control form-control-sm"
                                  style={{
                                    backgroundColor: '#eef2ff',
                                    color: '#1e3a8a',
                                    fontWeight: 700,
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'flex-end'
                                  }}
                                >
                                  {formatCurrency(
                                    round2(Math.max(0, parseNum(item.qty, 0)) * Math.max(0, parseNum(item.rate, 0)))
                                  )}
                                </div>
                              </div>
                            )}

                            <div style={{ textAlign: 'center', paddingTop: '18px' }}>
                              <button
                                type="button"
                                className="icon-btn"
                                style={{ color: 'var(--color-danger)' }}
                                onClick={() => removeSectionItem(cfg.section, idx)}
                                title={cfg.removeTitle}
                              >
                                <Trash2 size={16} />
                              </button>
                            </div>
                          </div>

                          {/* Description for the item */}
                          <div>
                            <input
                              type="text"
                              className="form-control form-control-sm"
                              placeholder={cfg.descPlaceholder}
                              value={item.description || ''}
                              onChange={(e) => handleItemChange(cfg.section, idx, 'description', e.target.value)}
                              style={{ fontSize: '12px' }}
                            />
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              );
            })}

            {/* Calculations & Taxes Grid */}
            <div className="invoice-calc-grid" style={{ marginBottom: '20px' }}>
              {/* Left Column: Tax Structure (if GST) & Discounts */}
              <div
                style={{
                  border: '1px solid var(--border-light)',
                  borderRadius: '8px',
                  padding: '16px',
                  backgroundColor: '#ffffff'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
                  <Percent size={16} style={{ color: 'var(--color-primary)' }} />
                  <h3 style={{ fontSize: '14px', fontWeight: 700, margin: 0 }}>Taxes & Discounts</h3>
                </div>

                {billType === 'gst' ? (
                  <div style={{ marginBottom: '16px', padding: '12px', backgroundColor: '#eff6ff', borderRadius: '6px', border: '1px solid #bfdbfe' }}>
                    <div style={{ fontSize: '12px', fontWeight: 700, color: '#1e40af', marginBottom: '8px' }}>
                      GST Tax Settings (Select Slab or Enter Percentages)
                    </div>

                    {/* Quick GST Slab Selector (auto-splits CGST & SGST or sets IGST) */}
                    <div style={{ marginBottom: '10px' }}>
                      <label className="form-label" style={{ fontSize: '11px', marginBottom: '4px' }}>
                        GST Rate (%) {effectiveGstRate > 0 ? `— Active: ${effectiveGstRate}%` : ''}
                      </label>
                      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                        {[0, 5, 12, 18, 28].map((slab) => {
                          const isSelected = Math.abs(effectiveGstRate - slab) < 0.01;
                          return (
                            <button
                              key={slab}
                              type="button"
                              onClick={() => handleTotalGstRateSelect(slab)}
                              style={{
                                padding: '4px 10px',
                                fontSize: '11.5px',
                                fontWeight: 700,
                                borderRadius: '5px',
                                cursor: 'pointer',
                                border: `1px solid ${isSelected ? '#1e40af' : '#bfdbfe'}`,
                                backgroundColor: isSelected ? '#1e40af' : '#ffffff',
                                color: isSelected ? '#ffffff' : '#1e40af'
                              }}
                            >
                              {slab}%
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div style={{ marginBottom: '10px' }}>
                      <label className="form-label" style={{ fontSize: '11px' }}>Tax Type</label>
                      <select
                        className="form-control form-control-sm"
                        value={taxType}
                        onChange={(e) => handleTaxTypeChange(e.target.value)}
                      >
                        <option value="cgst_sgst">Intra-State (CGST + SGST)</option>
                        <option value="igst">Inter-State (IGST)</option>
                      </select>
                    </div>

                    {taxType === 'igst' ? (
                      <div>
                        <label className="form-label" style={{ fontSize: '11px' }}>IGST (%)</label>
                        <input
                          type="number"
                          min="0"
                          max="100"
                          step="any"
                          placeholder="0"
                          className="form-control form-control-sm"
                          value={igstRate}
                          onChange={(e) => handleIndividualTaxRateChange('igst', e.target.value)}
                        />
                      </div>
                    ) : (
                      <div className="invoice-grid-2">
                        <div>
                          <label className="form-label" style={{ fontSize: '11px' }}>CGST (%)</label>
                          <input
                            type="number"
                            min="0"
                            max="100"
                            step="any"
                            placeholder="0"
                            className="form-control form-control-sm"
                            value={cgstRate}
                            onChange={(e) => handleIndividualTaxRateChange('cgst', e.target.value)}
                          />
                        </div>
                        <div>
                          <label className="form-label" style={{ fontSize: '11px' }}>SGST (%)</label>
                          <input
                            type="number"
                            min="0"
                            max="100"
                            step="any"
                            placeholder="0"
                            className="form-control form-control-sm"
                            value={sgstRate}
                            onChange={(e) => handleIndividualTaxRateChange('sgst', e.target.value)}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div style={{ marginBottom: '16px', padding: '12px', backgroundColor: '#ecfdf5', borderRadius: '6px', border: '1px solid #a7f3d0' }}>
                    <div style={{ fontSize: '12px', fontWeight: 700, color: '#065f46' }}>
                      ✓ Zero Tax Mode
                    </div>
                    <div style={{ fontSize: '11px', color: '#047857', marginTop: '2px' }}>
                      No tax calculation will be applied.
                    </div>
                  </div>
                )}

                {/* Discount */}
                <div className="invoice-grid-2">
                  <div>
                    <label className="form-label" style={{ fontSize: '11px' }}>Discount Type</label>
                    <select
                      className="form-control form-control-sm"
                      value={discountType}
                      onChange={(e) => {
                        const val = e.target.value;
                        setDiscountType(val);
                        if (lockGrandTotal && targetGrandTotal !== '') {
                          applyTargetGrandTotalSync(targetGrandTotal, { discountType: val });
                        }
                      }}
                    >
                      <option value="flat">Flat Amount (₹)</option>
                      <option value="percent">Percentage (%)</option>
                    </select>
                  </div>
                  <div>
                    <label className="form-label" style={{ fontSize: '11px' }}>Discount Value</label>
                    <input
                      type="number"
                      min="0"
                      className="form-control form-control-sm"
                      value={discountValue}
                      onChange={(e) => {
                        const val = e.target.value;
                        setDiscountValue(val);
                        if (lockGrandTotal && targetGrandTotal !== '') {
                          applyTargetGrandTotalSync(targetGrandTotal, { discountValue: val });
                        }
                      }}
                    />
                  </div>
                </div>

                {/* Additional Charges (Automatically included in Grand Total) */}
                <div style={{ marginTop: '14px', paddingTop: '12px', borderTop: '1px solid var(--border-light)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                    <label className="form-label" style={{ fontSize: '11px', margin: 0 }}>
                      Additional Charges (₹) <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>(enter charge name &amp; amount)</span>
                    </label>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      style={{ padding: '2px 8px', fontSize: '11px' }}
                      onClick={addAdditionalChargeRow}
                    >
                      <Plus size={12} />
                      Add Charge
                    </button>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {additionalChargesList.map((charge, idx) => (
                      <div key={charge.id || idx} className="invoice-additional-charge-row">
                        <div style={{ flex: 1, minWidth: '150px' }}>
                          {idx === 0 && (
                            <label className="form-label" style={{ fontSize: '10.5px', marginBottom: '2px' }}>
                              Charge Name
                            </label>
                          )}
                          <input
                            type="text"
                            className="form-control form-control-sm"
                            placeholder="Enter custom charge name (e.g. Delivery, Setup)"
                            value={charge.label}
                            onChange={(e) => handleAdditionalChargeChange(idx, 'label', e.target.value)}
                          />
                        </div>
                        <div className="invoice-additional-charge-amount">
                          {idx === 0 && (
                            <label className="form-label" style={{ fontSize: '10.5px', marginBottom: '2px' }}>
                              Amount (₹)
                            </label>
                          )}
                          <input
                            type="number"
                            min="0"
                            step="any"
                            className="form-control form-control-sm"
                            placeholder="0.00"
                            value={charge.amount}
                            onChange={(e) => handleAdditionalChargeChange(idx, 'amount', e.target.value)}
                          />
                        </div>
                        {(additionalChargesList.length > 1 || charge.label || charge.amount) && (
                          <button
                            type="button"
                            className="icon-btn"
                            style={{ color: 'var(--color-danger)', padding: '5px' }}
                            title="Remove charge"
                            onClick={() => removeAdditionalChargeRow(idx)}
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                  {additionalChargesTotal > 0 && (
                    <div style={{ marginTop: '6px', fontSize: '11.5px', fontWeight: 700, color: '#1e40af', textAlign: 'right' }}>
                      Total Additional Charges: +{formatCurrency(additionalChargesTotal)}
                    </div>
                  )}
                </div>

                {/* Round Off (Separate editable field below Tax, Discount & Additional Charges) */}
                <div style={{ marginTop: '14px', paddingTop: '12px', borderTop: '1px solid var(--border-light)' }}>
                  <label className="form-label" style={{ fontSize: '11px' }}>
                    Round Off (₹) <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>(+ to add, - to deduct)</span>
                  </label>
                  <input
                    type="number"
                    step="any"
                    placeholder="0.00"
                    className="form-control form-control-sm"
                    value={roundOff}
                    onChange={(e) => {
                      if (lockGrandTotal) {
                        setLockGrandTotal(false);
                        setTargetGrandTotal('');
                      }
                      setRoundOff(e.target.value);
                    }}
                  />
                </div>
              </div>

              {/* Right Column: Live Calculated Summary */}
              <div
                style={{
                  border: '1px solid var(--border-light)',
                  borderRadius: '8px',
                  padding: '16px',
                  backgroundColor: '#f8fafc',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between'
                }}
              >
                <div>
                  <h3 style={{ fontSize: '14px', fontWeight: 700, margin: '0 0 12px 0' }}>Financial Summary</h3>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', marginBottom: '8px' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Subtotal:</span>
                    <span style={{ fontWeight: 700 }}>{formatCurrency(subtotal)}</span>
                  </div>

                  {discountAmount > 0 && (
                    <>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', marginBottom: '8px', color: 'var(--color-danger)' }}>
                        <span>Discount {discountType === 'percent' ? `(${discountValue}%)` : ''}:</span>
                        <span style={{ fontWeight: 700 }}>-{formatCurrency(discountAmount)}</span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', marginBottom: '8px' }}>
                        <span style={{ color: 'var(--text-secondary)' }}>Taxable Value:</span>
                        <span style={{ fontWeight: 700 }}>{formatCurrency(taxableAmount)}</span>
                      </div>
                    </>
                  )}

                  {billType === 'gst' && (
                    <>
                      {taxType === 'igst' ? (
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12.5px', marginBottom: '6px', color: 'var(--text-secondary)' }}>
                          <span>IGST ({effectiveGstRate}%):</span>
                          <span style={{ fontWeight: 600 }}>{formatCurrency(igst)}</span>
                        </div>
                      ) : (
                        <>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12.5px', marginBottom: '6px', color: 'var(--text-secondary)' }}>
                            <span>CGST ({effectiveCgstRate}%):</span>
                            <span style={{ fontWeight: 600 }}>{formatCurrency(cgst)}</span>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12.5px', marginBottom: '6px', color: 'var(--text-secondary)' }}>
                            <span>SGST ({effectiveSgstRate}%):</span>
                            <span style={{ fontWeight: 600 }}>{formatCurrency(sgst)}</span>
                          </div>
                        </>
                      )}
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', marginBottom: '8px', borderTop: '1px solid var(--border-light)', paddingTop: '6px' }}>
                        <span style={{ fontWeight: 600, color: '#1e40af' }}>Total GST Tax:</span>
                        <span style={{ fontWeight: 700, color: '#1e40af' }}>{formatCurrency(totalTax)}</span>
                      </div>
                    </>
                  )}

                  {validAdditionalCharges.length > 0 && (
                    <div style={{ borderTop: '1px solid var(--border-light)', paddingTop: '6px', marginTop: '4px', marginBottom: '4px' }}>
                      {validAdditionalCharges.map((ch, idx) => (
                        <div key={ch.id || idx} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12.5px', marginBottom: '4px' }}>
                          <span style={{ color: 'var(--text-secondary)' }}>{ch.label || 'Additional Charges'}:</span>
                          <span style={{ fontWeight: 700, color: '#0f172a' }}>+{formatCurrency(ch.amount)}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', marginTop: '4px', marginBottom: '4px' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Round Off:</span>
                    <span
                      style={{
                        fontWeight: 700,
                        color: effectiveRoundOff < 0 ? 'var(--color-danger)' : effectiveRoundOff > 0 ? '#047857' : 'var(--text-main)'
                      }}
                    >
                      {effectiveRoundOff > 0
                        ? `+${formatCurrency(effectiveRoundOff)}`
                        : effectiveRoundOff < 0
                          ? `-${formatCurrency(Math.abs(effectiveRoundOff))}`
                          : formatCurrency(0)}
                    </span>
                  </div>
                </div>

                <div
                  style={{
                    backgroundColor: '#0f172a',
                    color: '#ffffff',
                    padding: '12px 14px',
                    borderRadius: '6px',
                    marginTop: '10px'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                    <div>
                      <div style={{ fontSize: '14px', fontWeight: 800 }}>Grand Total (Editable):</div>
                      <div style={{ fontSize: '10.5px', color: '#94a3b8', marginTop: '2px' }}>
                        {lockGrandTotal
                          ? 'Target amount locked — Subtotal & GST auto-adjusted'
                          : 'Type final amount to auto-adjust price & GST'}
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', backgroundColor: '#1e293b', border: `1px solid ${lockGrandTotal ? '#60a5fa' : '#334155'}`, borderRadius: '6px', padding: '4px 10px' }}>
                      <span style={{ fontSize: '16px', fontWeight: 800, color: '#93c5fd' }}>₹</span>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        aria-label="Grand Total"
                        value={isGrandTotalFocused ? targetGrandTotal : (lockGrandTotal ? targetGrandTotal : String(grandTotal))}
                        onFocus={(e) => {
                          setIsGrandTotalFocused(true);
                          if (!lockGrandTotal) {
                            setTargetGrandTotal(grandTotal > 0 ? String(grandTotal) : '');
                          }
                          e.target.select();
                        }}
                        onBlur={() => {
                          setIsGrandTotalFocused(false);
                          if (String(targetGrandTotal).trim() === '') {
                            setLockGrandTotal(false);
                            baselineItemsRef.current = null;
                            return;
                          }
                          if (lockGrandTotal && targetGrandTotal !== '') {
                            const num = parseNum(targetGrandTotal, NaN);
                            if (!Number.isNaN(num)) {
                              setTargetGrandTotal(String(round2(Math.max(0, num))));
                            }
                          }
                        }}
                        onChange={(e) => handleGrandTotalInputChange(e.target.value)}
                        style={{
                          width: '130px',
                          background: 'transparent',
                          border: 'none',
                          outline: 'none',
                          color: '#ffffff',
                          fontSize: '17px',
                          fontWeight: 800,
                          textAlign: 'right'
                        }}
                      />
                    </div>
                  </div>

                  {lockGrandTotal && (
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '8px', paddingTop: '6px', borderTop: '1px solid #334155', fontSize: '11px' }}>
                      <span style={{ color: '#93c5fd' }}>
                        Verified Total: <strong>{formatCurrency(grandTotal)}</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setLockGrandTotal(false);
                          setTargetGrandTotal('');
                          baselineItemsRef.current = null;
                        }}
                        style={{
                          background: 'transparent',
                          border: '1px solid #475569',
                          color: '#e2e8f0',
                          borderRadius: '4px',
                          padding: '2px 8px',
                          fontSize: '10.5px',
                          cursor: 'pointer'
                        }}
                      >
                        Unlock Target Mode
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Bank Details Verification Section */}
            <div
              style={{
                border: '1px solid var(--border-light)',
                borderRadius: '8px',
                padding: '16px',
                marginBottom: '16px',
                backgroundColor: '#ffffff'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
                <CreditCard size={16} style={{ color: 'var(--color-primary)' }} />
                <h3 style={{ fontSize: '14px', fontWeight: 700, margin: 0 }}>Company Bank Account (Printed on Bill)</h3>
              </div>

              <div className="invoice-grid-3" style={{ marginBottom: '10px' }}>
                <div className="form-group">
                  <label className="form-label" style={{ fontSize: '11px' }}>Account Name</label>
                  <input
                    type="text"
                    className="form-control form-control-sm"
                    value={bankHolder}
                    onChange={(e) => setBankHolder(e.target.value)}
                    placeholder="Account Name"
                  />
                </div>
                <div className="form-group">
                  <label className="form-label" style={{ fontSize: '11px' }}>Bank Name</label>
                  <input
                    type="text"
                    className="form-control form-control-sm"
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    placeholder="e.g. ICICI Bank"
                  />
                </div>
                <div className="form-group">
                  <label className="form-label" style={{ fontSize: '11px' }}>Account Number</label>
                  <input
                    type="text"
                    className="form-control form-control-sm"
                    value={bankAccount}
                    onChange={(e) => setBankAccount(e.target.value)}
                    placeholder="e.g. 50200084920194"
                  />
                </div>
              </div>

              <div className="invoice-grid-3">
                <div className="form-group">
                  <label className="form-label" style={{ fontSize: '11px' }}>IFSC Code</label>
                  <input
                    type="text"
                    className="form-control form-control-sm"
                    value={bankIfsc}
                    onChange={(e) => setBankIfsc(e.target.value)}
                    placeholder="e.g. ICIC0001234"
                  />
                </div>
                <div className="form-group">
                  <label className="form-label" style={{ fontSize: '11px' }}>Branch Name</label>
                  <input
                    type="text"
                    className="form-control form-control-sm"
                    value={bankBranch}
                    onChange={(e) => setBankBranch(e.target.value)}
                    placeholder="Branch"
                  />
                </div>
                <div className="form-group">
                  <label className="form-label" style={{ fontSize: '11px' }}>UPI ID</label>
                  <input
                    type="text"
                    className="form-control form-control-sm"
                    value={bankUpi}
                    onChange={(e) => setBankUpi(e.target.value)}
                    placeholder="company@upi"
                  />
                </div>
              </div>
            </div>

            {/* Editable Terms & Conditions Section */}
            <div
              style={{
                border: '1px solid var(--border-light)',
                borderRadius: '8px',
                padding: '16px',
                marginBottom: '16px',
                backgroundColor: '#ffffff'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <FileText size={16} style={{ color: 'var(--color-primary)' }} />
                  <h3 style={{ fontSize: '14px', fontWeight: 700, margin: 0 }}>Terms &amp; Conditions</h3>
                </div>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={addTerm}
                >
                  <Plus size={14} />
                  Add Term
                </button>
              </div>

              {termsList.length === 0 ? (
                <div
                  style={{
                    padding: '14px',
                    borderRadius: '6px',
                    backgroundColor: '#f8fafc',
                    border: '1px dashed #cbd5e1',
                    textAlign: 'center',
                    color: 'var(--text-secondary)',
                    fontSize: '12.5px'
                  }}
                >
                  No terms added. Click <strong>+ Add Term</strong> above to add custom terms &amp; conditions.
                </div>
              ) : (
                termsList.map((termText, tIdx) => (
                  <div
                    key={tIdx}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      marginBottom: tIdx === termsList.length - 1 ? 0 : '8px'
                    }}
                  >
                    <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-secondary)', minWidth: '22px' }}>
                      {tIdx + 1}.
                    </span>
                    <input
                      type="text"
                      className="form-control form-control-sm"
                      placeholder="Enter term or condition (e.g. Payment due within 15 days)"
                      value={termText}
                      onChange={(e) => handleTermChange(tIdx, e.target.value)}
                    />
                    <button
                      type="button"
                      className="icon-btn"
                      style={{ color: 'var(--color-danger)' }}
                      onClick={() => removeTerm(tIdx)}
                      title="Remove term"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                ))
              )}
            </div>

            {/* Notes */}
            <div className="form-group">
              <label className="form-label">Notes (Optional)</label>
              <textarea
                rows="2"
                className="form-control"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Optional notes or reference instructions for client"
              />
            </div>
          </div>

          <div className="modal-footer" style={{ padding: '14px 24px', backgroundColor: '#f8fafc', borderTop: '1px solid var(--border-light)' }}>
            <button type="button" className="btn btn-secondary" onClick={onClose} disabled={saving}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              <Save size={16} />
              {saving ? 'Saving...' : editingInvoice ? `Save Changes` : `Create ${docType === 'quotation' ? 'Quotation' : 'Invoice'}`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

