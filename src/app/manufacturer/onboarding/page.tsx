import { redirect } from "next/navigation";

/** Manufacturer access is invitation-only; prospective manufacturers book a demo instead. */
export default function ManufacturerOnboardingPage() {
  redirect("/book-a-demo");
}
