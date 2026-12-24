import type { Lead } from "./store.ts";

const RULES: Record<string, string> = {
  Indonesia: "WhatsApp and calls are normal here. Say who you are first, and stop if they ask you to.",
  "United Kingdom": "Sole traders count as individuals for email rules, so call or write instead, and check the TPS register before calling.",
  "United States": "Cold business email is allowed with your real name, a postal address and a way to opt out.",
  Canada: "Email needs consent in most cases. A phone call is the safer start.",
  Australia: "Email needs consent, though a published business address can count. Check the Do Not Call Register for calls.",
  Netherlands: "Email needs consent in most cases. Call instead, and offer to take them off your list.",
  Germany: "Cold email and most cold calls need prior consent. A letter is the safest first contact.",
};
export const rule = (country: string) => RULES[country] ?? "Rules differ per country. Check what is allowed before you send anything.";

export function openers(l: Lead, me: string, report: string) {
  const f = l.findings[0], problem = f.text.charAt(0).toLowerCase() + f.text.slice(1, -1);
  return [
    { id: "phone", label: "Phone", text: `Hi, is this ${l.name}? My name is ${me}, I build websites for local businesses.\n\nI looked at your website today and noticed something you may not know about: ${problem}.\n\nYou can check it yourself. ${f.proof}\n\nWould it help if I sent you a short page that shows what I found? There’s no charge for that.` },
    { id: "whatsapp", label: "WhatsApp", text: `Hi ${l.name}, I'm ${me} and I build websites. I noticed that ${problem}. I put what I found on one page, with how to check it yourself: ${report}\n\nIf you’d like help fixing it, just reply here. If not, no problem, I won’t message again.` },
    { id: "email", label: "Email", text: `Subject: Something wrong on the ${l.name} website\n\nHi,\n\nI'm ${me}, a web designer. While looking for a ${l.trade.toLowerCase()} in ${l.city} I noticed that ${problem}.\n\nHow to check: ${f.proof}\n\nEverything I found is on this page: ${report}\n\nI can fix it, or show you what a new homepage could look like. Reply and I’ll call you. If you’d rather not hear from me, tell me and I won’t write again.\n\n${me}` },
  ];
}
