const dateFmt = new Intl.DateTimeFormat("mr-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" });
const stampFmt = new Intl.DateTimeFormat("mr-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });
const rupeeFmt = new Intl.NumberFormat("en-IN");

export const formatDate = (iso: string) => dateFmt.format(new Date(iso));
export const formatStamp = (iso: string) => stampFmt.format(new Date(iso));
export const rupee = (n: number) => `₹${rupeeFmt.format(n)}`;
