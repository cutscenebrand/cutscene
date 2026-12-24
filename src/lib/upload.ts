import { API_BASE_URL } from "../config";

/** Puts a picture on the server and gives back its link. */
export async function uploadImage(file: Blob, name = "picture"): Promise<string> {
  const body = new FormData(), token = localStorage.getItem("cutscene_token");
  body.append("image", file, name);
  const response = await fetch(`${API_BASE_URL}/api/upload`, { method: "POST", body, headers: token ? { Authorization: `Bearer ${token}` } : {} });
  const answer = await response.json().catch(() => null);
  if (!response.ok || !answer?.url) throw new Error(answer?.message || "الصورة ما اترفعتش");
  return answer.url;
}
