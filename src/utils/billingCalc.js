/**
 * @file billingCalc.js
 * @description Bidirectional financial calculation utility for Invoice and Quotation modules.
 * Supports reverse-calculating taxable subtotal, line item prices, CGST/SGST/IGST, and exact
 * round-off whenever the user manually enters a target Grand Total or updates GST rates.
 */

export const round2 = (num) => Math.round((Number(num) || 0) * 100) / 100;

export function formatCustomerNameWithMr(rawName) {
  const str = String(rawName || '').trim();
  if (!str) return '';
  let cleaned = str.replace(/^(?:mr\.?\s*)+/i, '').trim();
  if (!cleaned) return str;
  cleaned = cleaned.replace(/\.([A-Za-z]{2,})/g, '. $1').replace(/\s+/g, ' ').trim();

  const formattedWords = cleaned.split(' ').map((word) => {
    const parts = word.split('.');
    return parts.map((seg) => {
      if (!seg) return '';
      if (seg.length === 1) return seg.toUpperCase();
      return seg.charAt(0).toUpperCase() + seg.slice(1).toLowerCase();
    }).join('.');
  });

  return `MR. ${formattedWords.join(' ')}`;
}

export function resolveProductHsnCode(item) {
  const currentSac = item?.sac_code !== undefined && item?.sac_code !== null && String(item.sac_code).trim() !== ''
    ? String(item.sac_code).trim()
    : '';
  const combinedText = `${item?.service_title || ''} ${item?.title || ''} ${item?.product_name || ''} ${item?.description || ''}`
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');

  const hasDiary = /diar(?:y|ies)|dair(?:y|ies)/i.test(combinedText);
  const hasCalendar = /cal[ae]nd(?:[ae]r?)|cal[ae]nt[ae]r/i.test(combinedText);

  let autoHsn = '';
  if (hasDiary && hasCalendar) {
    autoHsn = '4820, 4910';
  } else if (hasDiary) {
    autoHsn = '4820';
  } else if (hasCalendar) {
    autoHsn = '4910';
  }

  if (!currentSac || /^9983/i.test(currentSac)) {
    return autoHsn;
  }
  if (autoHsn === '4820, 4910' && (currentSac === '4820' || currentSac === '4910')) {
    return autoHsn;
  }
  return currentSac;
}

export function resolveServiceSacCode(item) {
  const itemType = String(item?.item_type || '').trim().toLowerCase() === 'product' ? 'product' : 'service';
  if (itemType === 'product') {
    return resolveProductHsnCode(item);
  }

  const currentSac = item?.sac_code !== undefined && item?.sac_code !== null && String(item.sac_code).trim() !== ''
    ? String(item.sac_code).trim()
    : '';

  const title = String(item?.service_title || item?.title || item?.product_name || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
  if (/web\s*site|web\s*dev|website\s*devel/.test(title)) {
    return '998314';
  }
  if (/d[ia]?g[ia]?t[ae]?l\s*m[ae]rk[ae]t|didital\s*market|dgital\s*market|social\s*media/.test(title)) {
    return '998313';
  }
  return currentSac;
}

export const parseNum = (val, fallback = 0) => {
  if (typeof val === 'number') return Number.isFinite(val) ? val : fallback;
  const cleaned = String(val ?? '').replace(/,/g, '').trim();
  if (!cleaned) return fallback;
  const parsed = parseFloat(cleaned);
  return Number.isNaN(parsed) ? fallback : parsed;
};

export function computeTaxFromTaxable({ taxableAmount, billType, taxType, cgstRate, sgstRate, igstRate }) {
  if (billType !== 'gst' || taxableAmount <= 0) {
    return { cgst: 0, sgst: 0, igst: 0, totalTax: 0 };
  }
  if (taxType === 'igst') {
    const igst = round2((taxableAmount * Math.max(0, igstRate)) / 100);
    return { cgst: 0, sgst: 0, igst, totalTax: igst };
  }
  const cgst = round2((taxableAmount * Math.max(0, cgstRate)) / 100);
  const sgst = round2((taxableAmount * Math.max(0, sgstRate)) / 100);
  return { cgst, sgst, igst: 0, totalTax: round2(cgst + sgst) };
}

/**
 * Given a desired Grand Total, inversely solves for taxable subtotal, adjusts service/product
 * item prices proportionally, calculates CGST/SGST/IGST, and guarantees final Grand Total equals target.
 */
export function computeReverseGrandTotal({
  targetGrandTotal,
  billType,
  taxType,
  cgstRate,
  sgstRate,
  igstRate,
  discountType,
  discountValue,
  additionalChargesTotal,
  serviceItems,
  productItems
}) {
  const goal = round2(Math.max(0, parseNum(targetGrandTotal, 0)));
  const extraCharges = round2(Math.max(0, parseNum(additionalChargesTotal, 0)));
  const netNeeded = round2(Math.max(0, goal - extraCharges));

  const rC = billType === 'gst' && taxType !== 'igst' ? Math.max(0, parseNum(cgstRate, 0)) : 0;
  const rS = billType === 'gst' && taxType !== 'igst' ? Math.max(0, parseNum(sgstRate, 0)) : 0;
  const rI = billType === 'gst' && taxType === 'igst' ? Math.max(0, parseNum(igstRate, 0)) : 0;
  const totalPct = round2(rC + rS + rI);

  const idealTaxable = totalPct > 0 ? netNeeded / (1 + totalPct / 100) : netNeeded;
  const baseTaxable = round2(idealTaxable);
  let bestTaxable = Math.max(0, baseTaxable);
  let smallestGap = Infinity;

  for (let delta = -0.05; delta <= 0.0501; delta += 0.01) {
    const cand = round2(Math.max(0, baseTaxable + delta));
    const tx = computeTaxFromTaxable({
      taxableAmount: cand,
      billType,
      taxType,
      cgstRate: rC,
      sgstRate: rS,
      igstRate: rI
    });
    const gap = Math.abs(round2(cand + tx.totalTax) - netNeeded);
    if (
      gap < smallestGap - 1e-6 ||
      (Math.abs(gap - smallestGap) <= 1e-6 && Math.abs(cand - idealTaxable) < Math.abs(bestTaxable - idealTaxable))
    ) {
      smallestGap = gap;
      bestTaxable = cand;
    }
  }

  // Invert discount to find required item subtotal
  const discVal = Math.max(0, parseNum(discountValue, 0));
  let targetSubtotal = bestTaxable;
  if (bestTaxable > 0) {
    if (discountType === 'percent' && discVal > 0 && discVal < 100) {
      const idealSub = round2(bestTaxable / (1 - discVal / 100));
      let matched = idealSub;
      for (let d = -0.03; d <= 0.0301; d += 0.01) {
        const candSub = round2(Math.max(0, idealSub + d));
        const disc = round2((candSub * discVal) / 100);
        if (round2(candSub - disc) === bestTaxable) {
          matched = candSub;
          break;
        }
      }
      targetSubtotal = matched;
    } else if (discountType === 'flat' && discVal > 0) {
      targetSubtotal = round2(bestTaxable + discVal);
    }
  }

  const nextServices = (serviceItems || []).map(it => ({ ...it }));
  const nextProducts = (productItems || []).map(it => ({ ...it }));

  const itemAmount = (it, type) => {
    const r = Math.max(0, parseNum(it.rate, 0));
    if (type === 'product') {
      const q = (it.qty !== undefined && it.qty !== null && String(it.qty).trim() !== '') ? Math.max(0, parseNum(it.qty, 0)) : 1;
      return round2(q * r);
    }
    return round2(r);
  };

  if (nextServices.length === 0 && nextProducts.length === 0) {
    nextServices.push({
      id: Date.now() + Math.random(),
      item_type: 'service',
      service_title: 'IT Services',
      is_custom: false,
      description: '',
      sac_code: '',
      unit: 'Project',
      metric_type: 'qnt',
      qty: '',
      tenure: '',
      rate: targetSubtotal,
      amount: targetSubtotal
    });
  } else {
    const tagged = [
      ...nextServices.map((it, idx) => ({ section: 'service', idx, item: it, amt: itemAmount(it, 'service') })),
      ...nextProducts.map((it, idx) => ({ section: 'product', idx, item: it, amt: itemAmount(it, 'product') }))
    ];

    const currentSum = round2(tagged.reduce((s, x) => s + x.amt, 0));

    if (currentSum > 0) {
      const ratio = targetSubtotal / currentSum;
      tagged.forEach((entry) => {
        if (entry.amt <= 0) return;
        const scaled = round2(entry.amt * ratio);
        if (entry.section === 'service') {
          nextServices[entry.idx] = { ...entry.item, rate: scaled, amount: scaled };
        } else {
          const qty = (entry.item.qty !== undefined && entry.item.qty !== null && String(entry.item.qty).trim() !== '')
            ? Math.max(0.01, parseNum(entry.item.qty, 1))
            : 1;
          const newRate = round2(scaled / qty);
          nextProducts[entry.idx] = { ...entry.item, qty, rate: newRate, amount: round2(qty * newRate) };
        }
      });
    } else {
      // Distribute across all named items (or all products/services if unnamed) weighted by qty
      const namedEntries = tagged.filter(x => x.item.service_title && String(x.item.service_title).trim() !== '');
      const fallbackEntries = nextProducts.length > 0
        ? tagged.filter(x => x.section === 'product')
        : tagged;
      const targets = namedEntries.length > 0 ? namedEntries : fallbackEntries;

      const totalWeight = round2(
        targets.reduce((sum, entry) => {
          if (entry.section === 'service') return sum + 1;
          const q = (entry.item.qty !== undefined && entry.item.qty !== null && String(entry.item.qty).trim() !== '')
            ? Math.max(0.01, parseNum(entry.item.qty, 1))
            : 1;
          return sum + q;
        }, 0)
      ) || 1;
      const unitValue = targetSubtotal / totalWeight;

      targets.forEach((entry) => {
        if (entry.section === 'service') {
          const amt = round2(unitValue);
          nextServices[entry.idx] = { ...entry.item, rate: amt, amount: amt };
        } else {
          const qty = (entry.item.qty !== undefined && entry.item.qty !== null && String(entry.item.qty).trim() !== '')
            ? Math.max(0.01, parseNum(entry.item.qty, 1))
            : 1;
          const newRate = round2(unitValue);
          nextProducts[entry.idx] = { ...entry.item, qty, rate: newRate, amount: round2(qty * newRate) };
        }
      });
    }

    // Absorb 1-2 cent multi-item scaling remainder while keeping quantities unchanged
    const actualSubAfterScale = round2(
      nextServices.reduce((s, it) => s + itemAmount(it, 'service'), 0) +
      nextProducts.reduce((s, it) => s + itemAmount(it, 'product'), 0)
    );
    let subDiff = round2(targetSubtotal - actualSubAfterScale);
    if (subDiff !== 0) {
      let absorbed = false;
      for (let i = nextServices.length - 1; i >= 0; i -= 1) {
        const amt = itemAmount(nextServices[i], 'service');
        if (amt > 0) {
          const adjusted = round2(amt + subDiff);
          if (adjusted >= 0) {
            nextServices[i] = { ...nextServices[i], rate: adjusted, amount: adjusted };
            subDiff = 0;
            absorbed = true;
            break;
          }
        }
      }
      if (!absorbed) {
        for (let i = nextProducts.length - 1; i >= 0; i -= 1) {
          const q = (nextProducts[i].qty !== undefined && nextProducts[i].qty !== null && String(nextProducts[i].qty).trim() !== '')
            ? parseNum(nextProducts[i].qty, 1)
            : 1;
          const amt = itemAmount(nextProducts[i], 'product');
          if (q === 1 && amt > 0) {
            const adjusted = round2(amt + subDiff);
            if (adjusted >= 0) {
              nextProducts[i] = { ...nextProducts[i], rate: adjusted, amount: adjusted };
              subDiff = 0;
              absorbed = true;
              break;
            }
          }
        }
      }
      if (!absorbed && subDiff !== 0) {
        for (let i = nextProducts.length - 1; i >= 0; i -= 1) {
          const q = (nextProducts[i].qty !== undefined && nextProducts[i].qty !== null && String(nextProducts[i].qty).trim() !== '')
            ? parseNum(nextProducts[i].qty, 1)
            : 1;
          const r = Math.max(0, parseNum(nextProducts[i].rate, 0));
          if (r > 0 && q > 0) {
            const steps = Math.round(subDiff / (0.01 * q));
            if (steps !== 0) {
              const newRate = round2(r + steps * 0.01);
              if (newRate >= 0) {
                const oldAmt = round2(q * r);
                const newAmt = round2(q * newRate);
                subDiff = round2(subDiff - (newAmt - oldAmt));
                nextProducts[i] = { ...nextProducts[i], rate: newRate, amount: newAmt };
                if (Math.abs(subDiff) < 0.01) break;
              }
            }
          }
        }
      }
    }
  }

  // Forward verification pass to compute exact round-off needed (usually 0)
  const finalSub = round2(
    nextServices.reduce((s, it) => s + itemAmount(it, 'service'), 0) +
    nextProducts.reduce((s, it) => s + itemAmount(it, 'product'), 0)
  );
  let finalDiscount = 0;
  if (finalSub > 0) {
    if (discountType === 'percent') {
      finalDiscount = Math.min(finalSub, round2((finalSub * discVal) / 100));
    } else {
      finalDiscount = Math.min(finalSub, round2(discVal));
    }
  }
  const finalTaxable = round2(Math.max(0, finalSub - finalDiscount));
  const finalTax = computeTaxFromTaxable({
    taxableAmount: finalTaxable,
    billType,
    taxType,
    cgstRate: rC,
    sgstRate: rS,
    igstRate: rI
  });

  const exactRoundOff = round2(goal - (finalTaxable + finalTax.totalTax + extraCharges));

  return {
    serviceItems: nextServices,
    productItems: nextProducts,
    roundOff: exactRoundOff !== 0 ? String(exactRoundOff) : '',
    subtotal: finalSub,
    taxableAmount: finalTaxable,
    ...finalTax,
    grandTotal: round2(Math.max(0, finalTaxable + finalTax.totalTax + extraCharges + exactRoundOff))
  };
}
