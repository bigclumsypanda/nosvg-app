// Native SQL is a connection pool: BEGIN/COMMIT via separate execute calls is unsafe, use runTransaction. Numbers bind as f64.

export type SqlValue = string | number | null;
