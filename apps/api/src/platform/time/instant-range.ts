// A span of time for database range filters: `from` is inside it and `before`
// is not, so adjacent ranges neither overlap nor leave a gap. It lives in
// `platform/` so that the owning modules' readers can take it without naming
// reporting (Laundry reporting spec §4.10).
export interface InstantRange {
  from: Date;
  before: Date;
}
