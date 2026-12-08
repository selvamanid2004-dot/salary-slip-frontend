/**
 * @file pdfExport.js
 * @description Mobile-safe, desktop-locked A4 PDF export utility.
 * Clones the target document into an off-screen desktop-width stage (default 800px)
 * so mobile viewports, narrow screens, or modal scroll positions never distort alignment,
 * cause text overlaps, or clip document margins.
 */

import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';

/**
 * Waits for fonts and all images inside a cloned element to finish decoding cleanly.
 */
async function waitForCloneAssets(container) {
  if (document.fonts && document.fonts.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // ignore
    }
  }
  const images = Array.from(container.querySelectorAll('img'));
  await Promise.all(
    images.map(
      (img) =>
        new Promise((resolve) => {
          if (img.complete) {
            resolve();
            return;
          }
          const done = () => resolve();
          img.addEventListener('load', done, { once: true });
          img.addEventListener('error', done, { once: true });
          setTimeout(done, 2500);
        })
    )
  );
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
}

/**
 * Exports a DOM element by ID to an A4 portrait PDF with clean desktop geometry.
 */
export async function exportElementToPdf({
  elementId,
  fileName,
  desktopWidth = 800,
  marginMm = 5,
  singlePageOnly = false
}) {
  const source = document.getElementById(elementId);
  if (!source) {
    throw new Error(`Export target "${elementId}" not found.`);
  }

  // Mount isolated off-screen stage at fixed desktop width so mobile viewports never squish tables/fonts
  const stage = document.createElement('div');
  stage.setAttribute('aria-hidden', 'true');
  stage.style.cssText = [
    'position: fixed',
    'top: 0',
    'left: -15000px',
    `width: ${desktopWidth}px`,
    `min-width: ${desktopWidth}px`,
    `max-width: ${desktopWidth}px`,
    'background: #ffffff',
    'z-index: -9999',
    'pointer-events: none',
    'overflow: visible',
    'padding: 0',
    'margin: 0',
    'opacity: 1'
  ].join(';');

  const clone = source.cloneNode(true);
  clone.style.width = `${desktopWidth}px`;
  clone.style.minWidth = `${desktopWidth}px`;
  clone.style.maxWidth = `${desktopWidth}px`;
  clone.style.margin = '0';
  clone.style.boxSizing = 'border-box';
  clone.style.transform = 'none';

  stage.appendChild(clone);
  document.body.appendChild(stage);

  try {
    await waitForCloneAssets(clone);

    const targetWidth = desktopWidth;
    const targetHeight = Math.max(clone.scrollHeight, clone.offsetHeight, 100);

    const canvas = await html2canvas(clone, {
      scale: 2,
      useCORS: true,
      allowTaint: true,
      logging: false,
      backgroundColor: '#ffffff',
      scrollX: 0,
      scrollY: 0,
      x: 0,
      y: 0,
      width: targetWidth,
      height: targetHeight,
      windowWidth: targetWidth,
      windowHeight: targetHeight
    });

    const cloneRect = clone.getBoundingClientRect();
    const canvasScaleY = targetHeight > 0 ? canvas.height / targetHeight : 2;
    const atomicBlocks = Array.from(clone.querySelectorAll('tr, [data-pdf-block]'))
      .map((node) => {
        const r = node.getBoundingClientRect();
        const top = Math.max(0, Math.floor((r.top - cloneRect.top) * canvasScaleY));
        const bottom = Math.min(canvas.height, Math.ceil((r.bottom - cloneRect.top) * canvasScaleY));
        return { top, bottom };
      })
      .filter((b) => b.bottom > b.top);

    const pdf = new jsPDF({
      orientation: 'p',
      unit: 'mm',
      format: 'a4',
      compress: true
    });

    const pageWidth = 210;
    const pageHeight = 297;
    const printableWidth = pageWidth - marginMm * 2;
    const printableHeight = pageHeight - marginMm * 2;

    const mmPerPixel = printableWidth / canvas.width;
    const totalCanvasHeightMm = canvas.height * mmPerPixel;
    const pageCanvasHeight = Math.floor(printableHeight / mmPerPixel);

    if (singlePageOnly || totalCanvasHeightMm <= printableHeight * 1.04) {
      const scaleRatio = totalCanvasHeightMm > printableHeight ? printableHeight / totalCanvasHeightMm : 1;
      const finalWidthMm = printableWidth * scaleRatio;
      const finalHeightMm = Math.min(printableHeight, totalCanvasHeightMm * scaleRatio);
      const offsetX = marginMm + (printableWidth - finalWidthMm) / 2;

      pdf.addImage(
        canvas.toDataURL('image/png'),
        'PNG',
        offsetX,
        marginMm,
        finalWidthMm,
        finalHeightMm,
        undefined,
        'FAST'
      );
    } else {
      let renderedPixelsY = 0;
      let pageIndex = 0;

      while (renderedPixelsY < canvas.height) {
        if (pageIndex > 0) {
          pdf.addPage();
        }

        let endY = Math.min(canvas.height, renderedPixelsY + pageCanvasHeight);

        if (endY < canvas.height) {
          const intersecting = atomicBlocks.filter(
            (b) => b.top < endY && b.bottom > endY && (b.bottom - b.top) < pageCanvasHeight * 0.8
          );
          if (intersecting.length > 0) {
            const safeBreak = Math.min(...intersecting.map((b) => b.top));
            if (safeBreak > renderedPixelsY + 40) {
              endY = safeBreak;
            }
          }
        }

        const currentSliceHeight = Math.max(1, endY - renderedPixelsY);
        const sliceCanvas = document.createElement('canvas');
        sliceCanvas.width = canvas.width;
        sliceCanvas.height = currentSliceHeight;

        const sliceCtx = sliceCanvas.getContext('2d');
        sliceCtx.fillStyle = '#ffffff';
        sliceCtx.fillRect(0, 0, sliceCanvas.width, sliceCanvas.height);
        sliceCtx.drawImage(
          canvas,
          0,
          renderedPixelsY,
          canvas.width,
          currentSliceHeight,
          0,
          0,
          canvas.width,
          currentSliceHeight
        );

        const sliceDataUrl = sliceCanvas.toDataURL('image/png');
        const sliceHeightMm = currentSliceHeight * mmPerPixel;

        pdf.addImage(
          sliceDataUrl,
          'PNG',
          marginMm,
          marginMm,
          printableWidth,
          sliceHeightMm,
          undefined,
          'FAST'
        );

        renderedPixelsY = endY;
        pageIndex += 1;
      }
    }

    pdf.save(fileName);
  } finally {
    if (stage.parentNode) {
      stage.parentNode.removeChild(stage);
    }
  }
}
