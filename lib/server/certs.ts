import tls from "node:tls";
import type { CertInfo } from "@/lib/shared/types";

/** Connects to host:port over TLS and returns the leaf certificate's details (does not validate the chain). */
export function inspectCertificate(rawUrl: string, timeoutMs = 10_000): Promise<CertInfo> {
  let url: URL;
  try {
    url = new URL(/^[a-z]+:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`);
  } catch {
    return Promise.reject(new Error("Invalid URL"));
  }
  const host = url.hostname.replace(/^\[|\]$/g, "");
  const port = Number(url.port || 443);

  return new Promise((resolve, reject) => {
    const socket = tls.connect({
      host,
      port,
      servername: /^[\d.]+$|:/.test(host) ? undefined : host,
      rejectUnauthorized: false,
      timeout: timeoutMs,
    });
    const fail = (err: Error) => {
      socket.destroy();
      reject(err);
    };
    socket.once("timeout", () => fail(new Error(`Timed out connecting to ${host}:${port}`)));
    socket.once("error", fail);
    socket.once("secureConnect", () => {
      const c = socket.getPeerCertificate(false);
      socket.end();
      if (!c || !c.valid_to) return reject(new Error("Server did not present a certificate"));
      const pick = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? null;
      const subject = c.subject ? Object.entries(c.subject).map(([k, v]) => `${k}=${v}`).join(", ") : null;
      const issuer = c.issuer ? pick(c.issuer.O) ?? pick(c.issuer.CN) : null;
      const issuerCn = c.issuer ? pick(c.issuer.CN) : null;
      resolve({
        subject,
        commonName: c.subject ? pick(c.subject.CN) : null,
        sans: (c.subjectaltname ?? "")
          .split(",")
          .map((s) => s.trim().replace(/^(DNS|IP Address):/, ""))
          .filter(Boolean),
        issuer: issuer && issuerCn && issuer !== issuerCn ? `${issuer} (${issuerCn})` : issuer,
        serial: c.serialNumber ?? null,
        fingerprint: c.fingerprint256 ?? null,
        validFrom: new Date(c.valid_from).toISOString(),
        validTo: new Date(c.valid_to).toISOString(),
      });
    });
  });
}
