export class MockKV {
  constructor(entries = []) {
    this.store = new Map(entries);
    this.operations = [];
  }

  async get(key, type) {
    this.operations.push({ type: "get", key });
    const value = this.store.get(key);

    if (value === undefined) return null;
    return type === "json" ? JSON.parse(value) : value;
  }

  async put(key, value, options) {
    this.operations.push({ type: "put", key, options });
    this.store.set(key, value);
  }

  async delete(key) {
    this.operations.push({ type: "delete", key });
    this.store.delete(key);
  }

  async list({ prefix = "" } = {}) {
    this.operations.push({ type: "list", prefix });
    const keys = [...this.store.keys()]
      .filter((key) => key.startsWith(prefix))
      .map((name) => ({ name }));

    return { keys, list_complete: true };
  }
}
