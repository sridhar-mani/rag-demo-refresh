import { redirect } from "next/navigation";
import { ROUTES } from "@/lib/paths";

export default function Home() {
  redirect(ROUTES.chat);
}
