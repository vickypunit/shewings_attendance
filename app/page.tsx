import { redirect } from "next/navigation";

export default function Home() {
  redirect("/dashboard"); // static export: sends visitors to the dashboard
}
