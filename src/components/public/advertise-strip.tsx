import Link from "next/link";

export function AdvertiseStrip() {
  return (
    <section aria-label="जाहिरात" className="rounded-md bg-forest-900 px-6 py-10 text-center sm:px-12">
      <h2 className="mx-auto mt-2 max-w-2xl text-2xl font-bold text-white sm:text-3xl">जेऊरमध्ये व्यवसाय आहे? तुमच्या शेजाऱ्यांपर्यंत पोहोचा.</h2>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link href="/advertise" className="rounded-md bg-white px-5 py-2.5 text-sm font-medium text-forest-900 hover:bg-forest-100">जाहिरात द्या</Link>
        <Link href="/contact" className="rounded-md border border-forest-500 px-5 py-2.5 text-sm font-medium text-white hover:bg-forest-800">संपर्क करा</Link>
      </div>
    </section>
  );
}
