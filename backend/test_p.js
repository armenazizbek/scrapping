const puppeteer = require('puppeteer');

async function run() {
    console.log("Starting puppeteer...");
    const browser = await puppeteer.launch({ headless: 'new' });
    const page = await browser.newPage();
    
    // Intercept requests
    page.on('request', request => {
        const url = request.url();
        if (url.includes('dict') || url.includes('factor') || url.includes('lang=')) {
            console.log("Found request:", url);
        }
    });

    await page.goto('https://fonbet.by/', { waitUntil: 'networkidle2' });
    console.log("Done");
    await browser.close();
}
run();
