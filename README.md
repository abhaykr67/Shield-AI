<p align="center">
  <img src="docs/banner.png" alt="ShieldAI Banner" width="100%">
</p>
<p align="center">

![JavaScript](https://img.shields.io/badge/JavaScript-ES6+-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)

![Chrome Extension](https://img.shields.io/badge/Chrome-Extension-4285F4?style=for-the-badge&logo=googlechrome&logoColor=white)

![Machine Learning](https://img.shields.io/badge/Machine-Learning-orange?style=for-the-badge)

![OCR](https://img.shields.io/badge/OCR-Tesseract-green?style=for-the-badge)

![License](https://img.shields.io/badge/License-MIT-blue?style=for-the-badge)

</p>

## ShieldAI

### AI-Powered Social Engineering Defense System

## 📖 Overview

Modern phishing attacks are no longer limited to suspicious links or poorly written emails. Attackers now use Generative AI to create highly convincing messages, fake login pages, and image-based scams that closely resemble legitimate communication.

**ShieldAI** is an AI-powered browser extension designed to defend users against these evolving threats. It combines machine learning, OCR, URL intelligence, and rule-based threat detection to analyze suspicious content in real time and provide an immediate risk assessment before users interact with potentially malicious websites, emails, or messages.

Unlike traditional phishing detection tools that rely mainly on blacklists or keyword matching, ShieldAI performs multi-layer analysis by combining:

- 🧠 AI-based text classification
- 🌐 URL reputation and pattern analysis
- 🖼️ OCR for image-based scam detection
- 📧 Gmail email scanning
- ⚠️ Risk score generation
- 🛡️ Rule-based cybersecurity checks

This hybrid approach enables the extension to detect modern social engineering attacks more accurately while remaining lightweight, privacy-conscious, and compatible with Chromium-based browsers.
---

## Key Features

- Scam message detection in English, Hindi and Hinglish: digital arrest, KYC, OTP, UPI, fake apps, job, loan and investment scams
- Explains every warning: what was found, the exact words, and what to do next
- Suspicious URL analysis, with a bundled list of 57,000 known phishing links
- Reads text (English) and QR codes in images, offline
- Checks messages in Gmail, Outlook on the web and WhatsApp Web
- Spots fake Indian government sites and links hidden inside Outlook and Google redirects
- Warnings on dangerous pages, links and password fields
- Aggressive mode that blocks dangerous pages
- Trusted sites: one click in the popup when a result is wrong
- Works in Chromium-based browsers (Chrome 116 or newer)

---

## Tech Stack

- TypeScript, React
- HTML & CSS
- Vite
- Chrome Extension API
- Two small models that run on the device: links (87 KB) and message wording (175 KB)
- Tesseract OCR
- Tailwind CSS
- Playwright

---

## Workflow- Detection Pipeline

```mermaid
flowchart LR

A[🌍 Browser Content]
B[📧 Gmail Email]
C[🔗 URL]
D[🖼️ Image OCR]

A --> E
B --> E
C --> E
D --> E

E[🔍 ShieldAI Analysis Engine]

E --> F[🧠 AI Text Analysis]
E --> G[🌐 URL Analysis]
E --> H[🛡️ Rule Engine]
E --> I[📖 OCR Processing]

F --> J
G --> J
H --> J
I --> J

J[⚠️ Risk Score Engine]

J --> K{Threat Detected?}

K -->|Yes| L[🚨 Warning Popup]

K -->|No| M[✅ Safe Content]
```
---

### Detection Flow

The detection pipeline follows a multi-layer analysis approach to improve the accuracy of identifying phishing and social engineering attacks.

1. The browser extension continuously monitors webpages, emails, URLs, and image-based content.

2. All collected inputs are passed to the Multi-Layer Detection Engine.

3. The engine performs parallel analysis using:
   - AI-based text classification
   - URL reputation analysis
   - OCR-based image processing
   - Rule-based threat detection

4. The outputs from all detection modules are combined to generate a final risk score.

5. Based on the calculated score, ShieldAI either displays a security warning or marks the content as safe.

## System Architecture

```mermaid
flowchart TB

U[👤 User]

U --> E[🧩 Browser Extension]

E --> C[📄 Content Script]
E --> G[📧 Gmail Analyzer]
E --> P[🖼️ Popup Interface]

C --> D
G --> D

D[🧠 Multi-Layer Detection Engine]

D --> T[💬 AI Text Analysis]
D --> U1[🌐 URL Analysis]
D --> O[🖼️ OCR Processing]
D --> R[🛡️ Rule Engine]

T --> S
U1 --> S
O --> S
R --> S

S[⚠️ Risk Score Generator]

S --> W[🚨 Warning Interface]

W --> U
```
### Architecture Overview

ShieldAI follows a modular architecture in which the browser extension acts as the primary interface between the user and the detection engine.

The extension continuously captures webpages, emails, URLs, and image content for analysis. These inputs are processed through independent AI and cybersecurity modules including text classification, OCR, URL reputation analysis, and rule-based detection. The outputs from each module are aggregated by the Risk Score Generator to determine the likelihood of a social engineering attack. Finally, the user is presented with an immediate warning or safe status directly within the browser.

## ⚙ Installation

```bash
git clone https://github.com/abhaykr67/Shield-AI.git
```

```bash
npm install
```

```bash
npm run build
```

Open

```
chrome://extensions
```

Enable **Developer Mode** and click **Load unpacked**.

Select the generated **dist** folder to install the extension, then click **Agree and turn on** on the page that opens.

---

## Privacy

ShieldAI stays off until the user agrees on the welcome page, which opens after installation. Pages, emails, chats and images are analysed on your device. There is no ShieldAI server and no tracking. The [privacy policy](PRIVACY.md) has the details.

The extension downloads public phishing lists from OpenPhish and GitHub every six hours. It fetches the images it reads from the same address the page uses, without your cookies.

These checks send links to another service. They are off by default, and privacy mode turns them all off:

| Setting | Sends links to |
|---|---|
| Open short links in the background | The short link service |
| VirusTotal (needs your API key) | VirusTotal |
| Google Safe Browsing (needs your API key) | Google |

| Chrome permission | Why it is needed |
|---|---|
| Read data on all websites | Checking pages, links, emails and WhatsApp Web messages |
| `storage` | Settings and downloaded phishing lists |
| `declarativeNetRequest` | Blocking dangerous pages in aggressive mode |
| `alarms` | Refreshing the phishing lists |
| `offscreen` | Reading images in a hidden extension page |
| `history` (optional) | Asked for only when you click "Check my history" |

## Detection accuracy

Measured on 29 December 2026 on samples that were not used for training:

| Sample | Flagged |
|---|---|
| 300 phishing links live that day, blocklists switched off | 78% |
| 1,500 real web pages and home pages (false alarms) | 0.9% |

Messages, checked by wording alone (links in them are checked too when the extension runs). None of these were used for training:

| Sample | Flagged |
|---|---|
| 334 Indian scam messages, English, Hindi and Hinglish ([IndiaScam-Bench](https://huggingface.co/datasets/ArnabSaha1996/indiascam-9)) | 83% |
| 500 real scam SMS from many countries ([Kavach](https://huggingface.co/datasets/rajehsravi332/kavach-india-scam-sms)) | 64% |
| 200 phishing emails | 65% |
| 133 genuine Indian bank, shop and personal messages (false alarms) | 5% |
| 111 genuine messages written by AI to look like scams (false alarms) | 10% |
| 400 genuine SMS and 508 chat messages (false alarms) | 0.3% |
| 200 normal emails (false alarms) | 0% |
| 75 newsletters (false alarms) | 1.3% |

The emails date from 2002 to 2022, so results on current mail may differ. The Gmail, Outlook and WhatsApp Web layouts are not documented and can change; if warnings stop appearing there, the page scanners need an update. `npm test` checks a sample of links and messages.

## Development

If ShieldAI starts to read, keep or send something new, update `src/welcome/Welcome.tsx` and `PRIVACY.md`, and raise `CONSENT_VERSION` in `src/shared/consent.ts`. Everyone is then asked again before it runs.

| Command | What it does |
|---|---|
| `npx vitest run` | Unit and accuracy tests |
| `npm run test:e2e` | Builds the extension and tests it in Chromium (first run `npx playwright install chromium`) |
| `npm run setup` | Downloads missing source lists into `data/` (delete the old files first for fresh copies) |
| `npm run lists` | Rebuilds the compact lists in `public/datasets/` from `data/` |
| `npm run train` | Retrains the link model |
| `npm run train:text` | Retrains the message model (needs `data/messages/`, see the script) |
| `npm run package` | Builds the zip for the Chrome Web Store |

---

## Credits

The message model was trained on [IndiaScam-9](https://huggingface.co/datasets/ArnabSaha1996/indiascam-9) (Arnab Saha, CC BY 4.0), [Kavach India Scam SMS](https://huggingface.co/datasets/rajehsravi332/kavach-india-scam-sms) (CC BY 4.0) and, through it, SMS collected by Agarwal et al. (IMC 2025), Mishra and Soni (Mendeley Data, 2022) and Nahapetyan et al. (IEEE S&P 2024), [scam-ham-india](https://huggingface.co/datasets/anmolshrivastav/scam-ham-india) (Apache 2.0), the [SMS Spam Collection](https://archive.ics.uci.edu/dataset/228/sms+spam+collection) (CC BY 4.0) and the SpamAssassin public corpus. Known phishing links come from PhishTank and OpenPhish, and site popularity from Tranco.

## License

The code is under the [MIT License](LICENSE). The data listed under Credits keeps its own licences.
