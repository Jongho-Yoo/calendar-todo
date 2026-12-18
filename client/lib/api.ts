// 서버와 말하는 도구. 주소는 언제나 /api 로 시작하는 상대 주소 (SPEC 규칙 3)

export type Todo = { id: number; date: string; title: string; done: boolean };

export class ApiError extends Error {
  status: number;
  code: string;
  fields: Record<string, string>;
  constructor(status: number, code: string, message: string, fields: Record<string, string>) {
    super(message);
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

// 성공하면 { data } 의 data 를 돌려주고, 실패하면 ApiError 를 던진다
export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const headers: Record<string, string> = {};
  if (init?.body) headers["content-type"] = "application/json";

  let res: Response;
  try {
    res = await fetch(path, { ...init, headers });
  } catch {
    throw new ApiError(0, "NETWORK", "서버에 닿지 않아요", {});
  }

  if (res.status === 204) return undefined as T;

  const body = await res.json().catch(() => null);
  if (!res.ok) {
    const e = body?.error;
    throw new ApiError(
      res.status,
      e?.code ?? "SERVER_ERROR",
      e?.message ?? "서버에 문제가 생겼어요",
      e?.fields ?? {},
    );
  }
  return body.data as T;
}
