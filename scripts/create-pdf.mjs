import PDFDocument from "pdfkit";
import fs from "node:fs";

const output = "PaperTrail-Website-Guide.pdf";
const doc = new PDFDocument({ size: "A4", margin: 48 });
doc.pipe(fs.createWriteStream(output));

function title(text) {
  doc.moveDown(0.5).font("Helvetica-Bold").fontSize(18).fillColor("#146b5b").text(text);
  doc.moveDown(0.35);
}

function heading(text) {
  doc.moveDown(0.25).font("Helvetica-Bold").fontSize(12).fillColor("#182230").text(text);
  doc.moveDown(0.12);
}

function body(text) {
  doc.font("Helvetica").fontSize(10).fillColor("#3f4a56").text(text, { lineGap: 3 });
  doc.moveDown(0.35);
}

doc.font("Helvetica-Bold").fontSize(26).fillColor("#146b5b").text("PaperTrail");
doc.moveDown(0.2).font("Helvetica").fontSize(13).fillColor("#687386").text("Simple Website Guide");
doc.moveDown(1);

title("What this website is for");
body("PaperTrail is an order-tracking website for document-processing work. Staff use the operations dashboard to manage orders, and customers use the public status page to check a document without seeing internal information.");

title("Operations dashboard");
heading("Main menu");
body("The left sidebar contains Dashboard, Tracking, Orders, Courier, History, Shipments, Inventory, Fleet status, and Analytics. Dashboard shows an overview; Tracking shows open orders; Orders shows all orders; History lists recorded actions; and Shipments shows delivered orders. Inventory shows order volume by service, not physical stock. Courier assignments and vehicle locations are not tracked, and those pages explain that limitation.");

heading("Order summary");
body("The dashboard shows Total orders, In process, Cancelled, and Completed. All is the complete list, Success means delivered, and Pending means the order is not delivered yet. The supplied order model has no cancellation or failure stage, so the extra Cancelled and Failed counts remain at zero.");

heading("Search and filtering");
body("Search by order reference, customer name, or customer email. Use Stage and Status filters to narrow the table, and use the result tabs to show All, Success, Pending, or Failed orders. Select Reset filters to clear the search, stage, status, and result tabs.");

heading("Working with an order");
body("Enter your name in the operations header before changing an order. Move Next advances an order to the next stage. To hold an order, click Hold, enter a reason in the side panel, and select Put on hold. Resume returns a held order to the stage where it was paused. Successful actions open the order history automatically.");

heading("Today's top 10");
body("The dashboard prioritizes actionable open orders: late first, at-risk next, and on-track last. Within each group it sorts by due date, the customer's needed-by date, then reference. Delivered and on-hold orders are excluded.");

title("Customer tracking page");
body("Open /customer from the customer status link. The customer enters the order reference and the email address used when the order was placed. This protects the status from being visible to someone who does not know the correct email.");
body("For a quick demo, use reference PT-1001 and email asha.menon@example.com.");

title("How status is decided");
heading("Service timing");
body("Police certificate orders have 10 working days. Apostille orders have 7 working days. Fingerprint orders have 3 working days. Only Monday to Friday are counted.");

heading("Urgency");
body("Late means the due date has passed. At risk means it is due within the next two working days. On track means it has more time remaining. Delivered orders are considered completed.");

title("How the system works");
body("The Next.js frontend sends requests to the website API routes. The API routes read and update a local SQLite database named papertrail.sqlite. Order history is stored whenever an order moves, is held, or resumes.");

title("Important limits");
body("This is a working local demo. It has no sign-in or staff permissions; staff type their name, but this is not secure authentication. Courier tracking, vehicle locations, and physical inventory are not stored.");
body("The data is also stored in a local SQLite file. For a real shared deployment, the app should add login and permissions, use a hosted database, and back up the database regularly.");

doc.end();
