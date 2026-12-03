export function allowWrappedReview(host: string | null) {
  return (
    process.env.NODE_ENV === "development" &&
    process.env.BROEY_WRAPPED_REVIEW === "1" &&
    /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(host ?? "")
  );
}
