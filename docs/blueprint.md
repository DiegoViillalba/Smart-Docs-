# **App Name**: Smart Docs MX

## Core Features:

- User Authentication: Secure user authentication using Firebase Authentication with email/password.  Users are assigned roles (owner, contador, asistente) within a Despacho.
- Client Management: Create, view, and manage clients within a Despacho.  Data is stored in Cloud Firestore, organized in an Excel-like view.
- Document Upload & Storage: Upload accounting documents (in PDF, image, XML format) via drag-and-drop, storing them in Firebase Storage and creating corresponding records in Firestore.
- Automated OCR and Data Extraction: Process uploaded documents with the Gemini API for OCR and extraction of key accounting fields (date, folio, amounts, etc.). Cloud function calls Gemini API.  Includes error handling and a confidence score.
- Excel-Like Document View: Display documents in a filterable table (similar to Excel) showing key information. Allows to download original file.
- Document Detail View: Detailed view of individual documents, including extracted data, line items, and a confidence score indicator.  Allows manual editing of line items and account codes.
- Data Export to Excel: Export document data to an Excel (or CSV) file for further analysis, designed for import into Excel or Power BI. Gemini returns a 'confidenceScore', a number in the range 0–1 for each field.

## Style Guidelines:

- Primary color: Dark saturated blue (#3F51B5), chosen for its association with trust, security, and professionalism—qualities aligned with financial services. 
- Background color: Very light blue (#F0F2F8), provides a clean and professional backdrop that is easy on the eyes, ensures legibility, and reduces visual fatigue.
- Accent color: Vibrant orange (#FF9800), provides a contrasting but harmonious call to action. It draws attention to important elements and interactive components, making them easily recognizable and engaging.
- Body and headline font: 'PT Sans', a humanist sans-serif for a balance of modern look and approachability, suitable for both headlines and body text.
- Use professional and clear icons that are related to documents, clients, and settings. Consistent style throughout the interface.
- Dashboard layout with a left sidebar for navigation and main content area. Responsive design for use on laptops and tablets.
- Subtle transitions and animations for user interactions (e.g., loading, saving) to provide a smooth user experience.