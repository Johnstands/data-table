/** Polite announcements for sort and filter changes (R22). */
export function LiveRegion({ message }: { message: string }) {
  return (
    <div className="jdt-visually-hidden" role="status" aria-live="polite" aria-atomic="true">
      {message}
    </div>
  );
}
