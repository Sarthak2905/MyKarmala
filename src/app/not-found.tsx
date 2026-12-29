import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-xl px-4 py-32 text-center">
      <h1 className="text-4xl font-bold text-forest-900">पान सापडले नाही</h1>
      <p className="mt-3 text-ink-soft">तुम्ही शोधत असलेले पान अस्तित्वात नाही किंवा हलवले आहे.</p>
      <Link href="/" className="mt-8 inline-block rounded-md bg-forest-800 px-6 py-3 text-sm font-medium text-white hover:bg-forest-700">मुख्यपृष्ठावर जा</Link>
    </div>
  );
}
