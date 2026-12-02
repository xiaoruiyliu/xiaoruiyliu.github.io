import { useEffect } from "react";

type Props = {
  src: string;
  alt: string;
  onClose: () => void;
};

// Full-screen enlarged image; closes on click or Escape
const Lightbox = ({ src, alt, onClose }: Props) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4 cursor-zoom-out"
      onClick={onClose}
      role="dialog"
      aria-label={`${alt}, enlarged`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={alt} className="max-w-full max-h-full border-2 border-black bg-white" />
    </div>
  );
};

export default Lightbox;
