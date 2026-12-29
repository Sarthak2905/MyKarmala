"use client";

import { useEffect, useId, useRef, useState } from "react";
import { shrinkForUpload } from "@/lib/client-image";
import { ACCEPTED_IMAGE_TYPES, MAX_IMAGES_PER_ITEM, MAX_UPLOAD_BYTES, type ImageModule } from "@/lib/images";
import type { ImageDTO } from "@/types/image";
import { MediaImage } from "@/components/shared/media-image";

type Props = {
  module: ImageModule;
  initial: ImageDTO[];
  /** Lets the form disable its Save button while a picture is still uploading. */
  onBusyChange?: (busy: boolean) => void;
};

const btn = "rounded-md border border-line px-2.5 py-1 text-xs text-ink hover:border-forest-500 disabled:opacity-50";

async function sendOne(file: File, module: ImageModule): Promise<{ image?: ImageDTO; error?: string }> {
  const body = new FormData();
  body.set("module", module);
  body.set("file", file);
  try {
    const res = await fetch("/api/admin/uploads", { method: "POST", body });
    const data = (await res.json().catch(() => ({}))) as { image?: ImageDTO; error?: string };
    if (!res.ok || !data.image) return { error: data.error ?? "The picture could not be uploaded." };
    return { image: data.image };
  } catch {
    return { error: "The picture could not be uploaded. Check your internet connection and try again." };
  }
}

/**
 * Picture picker for the admin forms. Each picture uploads as soon as it is chosen; the form only saves the list in a hidden `images` field.
 * The first picture is the cover. Removing a picture here takes effect when the form is saved.
 */
export function ImageUploader({ module, initial, onBusyChange }: Props) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<ImageDTO[]>(initial);
  const [uploading, setUploading] = useState(0);
  const [errors, setErrors] = useState<string[]>([]);
  const [status, setStatus] = useState("");

  useEffect(() => {
    onBusyChange?.(uploading > 0);
  }, [uploading, onBusyChange]);

  const room = MAX_IMAGES_PER_ITEM - items.length;

  async function onPick(files: FileList | null) {
    const chosen = Array.from(files ?? []);
    if (input.current) input.current.value = ""; // so the same file can be chosen again
    if (chosen.length === 0) return;

    const problems: string[] = [];
    const accepted = chosen.slice(0, Math.max(0, room));
    if (chosen.length > accepted.length) problems.push(`You can add at most ${MAX_IMAGES_PER_ITEM} pictures. ${chosen.length - accepted.length} file(s) were skipped.`);
    setErrors(problems);

    setUploading((n) => n + accepted.length);
    let done = 0;
    let added = 0;
    for (const original of accepted) {
      setStatus(`Uploading picture ${done + 1} of ${accepted.length}…`);
      const file = await shrinkForUpload(original);
      if (file.size > MAX_UPLOAD_BYTES) {
        problems.push(`${original.name}: the picture is too large. Use one under ${MAX_UPLOAD_BYTES / (1024 * 1024)} MB.`);
      } else {
        const result = await sendOne(file, module);
        if (result.image) {
          const image = result.image;
          added += 1;
          setItems((prev) => (prev.length < MAX_IMAGES_PER_ITEM && !prev.some((p) => p.key === image.key) ? [...prev, image] : prev));
        } else {
          problems.push(`${original.name}: ${result.error}`);
        }
      }
      done += 1;
      setUploading((n) => n - 1);
      setErrors([...problems]);
    }
    setStatus(`${added} picture(s) added.`);
  }

  const makeCover = (key: string) => setItems((prev) => [...prev.filter((i) => i.key === key), ...prev.filter((i) => i.key !== key)]);
  const remove = (key: string) => setItems((prev) => prev.filter((i) => i.key !== key));
  const hidden = JSON.stringify(items.map(({ key, width, height }) => ({ key, width, height })));

  return (
    <fieldset className="grid gap-3 rounded-lg border border-line p-4">
      <legend className="px-1 text-sm font-medium text-ink">Pictures</legend>
      <input type="hidden" name="images" value={hidden} />

      {items.length > 0 && (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5" aria-label="Uploaded pictures">
          {items.map((img, index) => (
            <li key={img.key} className="grid gap-2">
              <div className="relative aspect-[4/3] overflow-hidden rounded-md bg-forest-50">
                {img.thumbUrl ? <MediaImage src={img.thumbUrl} alt={`Picture ${index + 1}`} sizes="200px" /> : <span className="grid h-full place-items-center px-2 text-center text-xs text-ink-soft">Preview not available</span>}
                {index === 0 && <span className="absolute left-1.5 top-1.5 rounded-full bg-forest-800 px-2 py-0.5 text-[11px] font-medium text-white">Cover</span>}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {index > 0 && <button type="button" className={btn} onClick={() => makeCover(img.key)} aria-label={`Make picture ${index + 1} the cover`}>Make cover</button>}
                <button type="button" className={btn} onClick={() => remove(img.key)} aria-label={`Remove picture ${index + 1}`}>Remove</button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <div>
        <label htmlFor={id} className="mb-1.5 block text-sm text-ink">Add pictures</label>
        <input
          ref={input}
          id={id}
          type="file"
          accept={ACCEPTED_IMAGE_TYPES.join(",")}
          multiple
          disabled={uploading > 0 || room <= 0}
          onChange={(e) => void onPick(e.target.files)}
          aria-describedby={`${id}-hint`}
          className="block w-full text-sm text-ink file:mr-3 file:h-10 file:rounded-lg file:border-0 file:bg-forest-800 file:px-4 file:text-sm file:font-medium file:text-white hover:file:bg-forest-700 disabled:opacity-60"
        />
        <p id={`${id}-hint`} className="mt-1 text-xs text-ink-soft">
          JPG, PNG or WebP, up to {MAX_IMAGES_PER_ITEM} pictures. The first one is the cover. Pictures are shrunk and saved when you choose them; removals apply when you save.
        </p>
      </div>

      <p className="sr-only" role="status" aria-live="polite">{status}</p>
      {uploading > 0 && <p className="text-sm text-ink-soft" aria-hidden="true">Uploading…</p>}
      {errors.length > 0 && (
        <ul role="alert" className="grid gap-1 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">
          {errors.map((e) => <li key={e}>{e}</li>)}
        </ul>
      )}
    </fieldset>
  );
}
