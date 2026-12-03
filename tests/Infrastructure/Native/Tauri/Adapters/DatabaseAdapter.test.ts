import { describe, expect, it, vi } from "vitest";

const { invokeMock, databaseMock } = vi.hoisted(() => ({
  invokeMock: vi.fn(),
  databaseMock: {
    load: vi.fn(),
    execute: vi.fn(),
    select: vi.fn(),
    close: vi.fn(),
  },
}));

vi.mock("@tauri-apps/api/core", () => ({ invoke: invokeMock }));

vi.mock("@tauri-apps/plugin-sql", () => {
  class MockDatabase
  {
    static load = databaseMock.load;
    execute = databaseMock.execute;
    select = databaseMock.select;
    close = databaseMock.close;
  }

  return { default: MockDatabase };
});

import { DatabaseAdapter } from "@/Infrastructure/Native/Tauri/Adapters/DatabaseAdapter";

function mockLoadedDatabase(): {
  execute: typeof databaseMock.execute;
  select: typeof databaseMock.select;
  close: typeof databaseMock.close;
}
{
  return {
    execute: databaseMock.execute,
    select: databaseMock.select,
    close: databaseMock.close,
  };
}

describe("database adapter command contract", () => {
  it("resolves the database location through app.database_info and caches it", async () => {
    invokeMock.mockResolvedValueOnce({ path: "/app-data/nosvg.db" });

    const adapter = DatabaseAdapter.create();
    await expect(adapter.getInfo()).resolves.toEqual({ path: "/app-data/nosvg.db" });
    await expect(adapter.getInfo()).resolves.toEqual({ path: "/app-data/nosvg.db" });
    expect(invokeMock).toHaveBeenCalledTimes(1);
    expect(invokeMock).toHaveBeenCalledWith("app.database_info");
  });

  it("loads the plugin database with the deterministic sqlite: connection string", async () => {
    invokeMock.mockResolvedValueOnce({ path: "/app-data/nosvg.db" });
    databaseMock.load.mockClear().mockResolvedValueOnce(mockLoadedDatabase());

    const adapter = DatabaseAdapter.create();
    await adapter.load();

    expect(invokeMock).toHaveBeenCalledWith("app.database_info");
    expect(databaseMock.load).toHaveBeenCalledWith("sqlite:/app-data/nosvg.db");
  });

  it("maps plugin execute results into the typed SqlExecResult", async () => {
    invokeMock.mockResolvedValueOnce({ path: "/app-data/nosvg.db" });
    databaseMock.load.mockClear().mockResolvedValueOnce(mockLoadedDatabase());
    databaseMock.execute.mockClear().mockResolvedValueOnce({ rowsAffected: 1, lastInsertId: 7 });

    const adapter = DatabaseAdapter.create();

    await expect(adapter.execute("INSERT INTO t VALUES (?)", ["x"])).resolves.toEqual({
      rowsAffected: 1,
      lastInsertId: 7,
    });

    expect(databaseMock.execute).toHaveBeenCalledWith("INSERT INTO t VALUES (?)", ["x"]);
  });

  it("maps an absent lastInsertId to null", async () => {
    invokeMock.mockResolvedValueOnce({ path: "/app-data/nosvg.db" });
    databaseMock.load.mockClear().mockResolvedValueOnce(mockLoadedDatabase());
    databaseMock.execute.mockClear().mockResolvedValueOnce({ rowsAffected: 0 });

    const adapter = DatabaseAdapter.create();

    await expect(adapter.execute("UPDATE t SET v = 1")).resolves.toEqual({
      rowsAffected: 0,
      lastInsertId: null,
    });
  });

  it("forwards select results as rows", async () => {
    invokeMock.mockResolvedValueOnce({ path: "/app-data/nosvg.db" });
    databaseMock.load.mockClear().mockResolvedValueOnce(mockLoadedDatabase());
    databaseMock.select.mockClear().mockResolvedValueOnce([{ id: "a" }]);

    const adapter = DatabaseAdapter.create();
    await expect(adapter.select("SELECT * FROM t")).resolves.toEqual([{ id: "a" }]);
  });

  it("routes atomic batches to the narrow db.transaction command", async () => {
    invokeMock.mockResolvedValueOnce({ path: "/app-data/nosvg.db" });
    databaseMock.load.mockClear().mockResolvedValueOnce(mockLoadedDatabase());
    invokeMock.mockResolvedValueOnce(undefined);

    const adapter = DatabaseAdapter.create();

    await adapter.runTransaction([
      { sql: "UPDATE a SET x = 1" },
      { sql: "UPDATE b SET y = ?", params: [2] },
    ]);

    expect(invokeMock).toHaveBeenCalledWith("db.transaction", {
      request: {
        steps: [
          { sql: "UPDATE a SET x = 1", params: [] },
          { sql: "UPDATE b SET y = ?", params: [2] },
        ],
      },
    });
  });

  it("closes the loaded plugin database", async () => {
    invokeMock.mockResolvedValueOnce({ path: "/app-data/nosvg.db" });
    databaseMock.load.mockClear().mockResolvedValueOnce(mockLoadedDatabase());
    databaseMock.close.mockClear().mockResolvedValueOnce(true);

    const adapter = DatabaseAdapter.create();
    await adapter.load();
    await adapter.close();

    expect(databaseMock.close).toHaveBeenCalled();
  });

  it("maps a native failure during database load to a typed error", async () => {
    invokeMock.mockResolvedValueOnce({ path: "/app-data/nosvg.db" });

    databaseMock.load
      .mockClear()
      .mockRejectedValueOnce("Command plugin:sql|load not allowed by ACL");

    const adapter = DatabaseAdapter.create();
    await expect(adapter.load()).rejects.toMatchObject({ code: "permission.denied" });
  });
});
