const puppeteer = require('puppeteer');
const path = require('path');

(async () => {
    const filePath = path.resolve(__dirname, 'Finished Presentations/atorie-apple-minimal.html');
    const outputPath = path.resolve(__dirname, 'Finished Presentations/atorie-apple-minimal.pdf');

    const browser = await puppeteer.launch({
        executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
        args: ['--no-sandbox', '--disable-setuid-sandbox']
    });

    const page = await browser.newPage();

    // 16:9 slide dimensions (1400 × 787 — matches the stage aspect ratio)
    const slideWidth  = 1400;
    const slideHeight = 787;

    await page.setViewport({ width: slideWidth, height: slideHeight, deviceScaleFactor: 2 });

    await page.goto(`file://${filePath}`, { waitUntil: 'networkidle0' });

    // Wait for fonts and animations to settle
    await new Promise(r => setTimeout(r, 1500));

    // Get total slide count from the DOM
    const totalSlides = await page.evaluate(() => {
        return document.querySelectorAll('.slide').length;
    });

    console.log(`Found ${totalSlides} slides`);

    const screenshots = [];

    for (let i = 0; i < totalSlides; i++) {
        // Activate the correct slide directly via JS
        await page.evaluate((index) => {
            const slides = document.querySelectorAll('.slide');
            slides.forEach((s, idx) => {
                s.classList.toggle('active', idx === index);
            });
            // Show all animated elements on this slide immediately
            slides[index].querySelectorAll('.anim').forEach(el => {
                el.classList.add('animate-in');
            });
            // Trigger bar fills
            slides[index].querySelectorAll('.bar-fill').forEach(bar => {
                if (bar.dataset.width) bar.style.width = bar.dataset.width;
            });
        }, i);

        await new Promise(r => setTimeout(r, 300));

        const screenshot = await page.screenshot({ type: 'png', encoding: 'base64' });
        screenshots.push(screenshot);
        console.log(`  Captured slide ${i + 1}/${totalSlides}`);
    }

    await browser.close();

    // Build PDF from screenshots using a second page
    const browser2 = await puppeteer.launch({
        executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
        args: ['--no-sandbox']
    });
    const pdfPage = await browser2.newPage();

    // Build a simple HTML page with all slides as images
    const imagesHtml = screenshots.map(b64 =>
        `<div class="page"><img src="data:image/png;base64,${b64}"></div>`
    ).join('\n');

    const html = `<!DOCTYPE html>
<html>
<head>
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { background: #fff; }
  .page {
    width: 100vw;
    height: 100vh;
    display: flex;
    align-items: center;
    justify-content: center;
    page-break-after: always;
    overflow: hidden;
  }
  .page img {
    width: 100%;
    height: 100%;
    object-fit: contain;
  }
</style>
</head>
<body>${imagesHtml}</body>
</html>`;

    await pdfPage.setContent(html, { waitUntil: 'networkidle0' });

    await pdfPage.pdf({
        path: outputPath,
        width: `${slideWidth}px`,
        height: `${slideHeight}px`,
        printBackground: true,
        margin: { top: 0, right: 0, bottom: 0, left: 0 }
    });

    await browser2.close();

    console.log(`\nPDF saved to: ${outputPath}`);
})();
