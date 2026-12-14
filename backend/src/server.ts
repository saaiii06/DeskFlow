import "dotenv/config";
import app from "./app.js";
import { connectDatabase } from "./config/db.js";
const port = Number(process.env.PORT) || 5000;
if (!process.env.MONGODB_URI || !process.env.JWT_SECRET) {
  console.error(
    "MONGODB_URI and JWT_SECRET must be configured in backend/.env",
  );
  process.exit(1);
}
connectDatabase(process.env.MONGODB_URI)
  .then(() =>
    app.listen(port, () =>
      console.log(`✓ DeskFlow API listening at http://localhost:${port}`),
    ),
  )
  .catch((err) => {
    console.error("Database connection failed:", err);
    process.exit(1);
  });
