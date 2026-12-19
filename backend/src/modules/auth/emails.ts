import type { Mail } from "../../lib/mailer.ts";

const escapeHtml = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!,
  );

/** A short email with one call-to-action link, as both plain text and simple HTML. */
function layout(opts: {
  to: string;
  subject: string;
  greetingName: string;
  paragraphs: string[];
  action?: { label: string; url: string };
  footer: string;
}): Mail {
  const { action } = opts;
  const text = [
    `Hi ${opts.greetingName},`,
    ...opts.paragraphs,
    ...(action ? [`${action.label}: ${action.url}`] : []),
    opts.footer,
    "— Antenatogram",
  ].join("\n\n");

  const p = (s: string) => `<p style="margin:0 0 16px">${escapeHtml(s)}</p>`;
  const html = `<!doctype html>
<html><body style="margin:0;padding:24px;background:#f7f6f3;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#1c1a17;line-height:1.5">
<div style="max-width:480px;margin:0 auto;background:#fff;border-radius:12px;border:1px solid #e2dfd8;padding:32px">
${p(`Hi ${opts.greetingName},`)}
${opts.paragraphs.map(p).join("\n")}
${
  action
    ? `<p style="margin:24px 0"><a href="${escapeHtml(action.url)}" style="display:inline-block;background:#0f5f59;color:#fff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:600">${escapeHtml(action.label)}</a></p>
<p style="margin:0 0 16px;font-size:13px;color:#5b564e">Or paste this link into your browser:<br><span style="word-break:break-all">${escapeHtml(action.url)}</span></p>`
    : ""
}
<p style="margin:24px 0 0;font-size:13px;color:#5b564e">${escapeHtml(opts.footer)}</p>
</div></body></html>`;

  return { to: opts.to, subject: opts.subject, text, html };
}

export function verifyEmailMail(to: string, name: string, url: string): Mail {
  return layout({
    to,
    subject: "Confirm your email for Antenatogram",
    greetingName: name,
    paragraphs: ["Confirm your email address to finish setting up your Antenatogram account."],
    action: { label: "Confirm email", url },
    footer: "This link expires in 24 hours. If you didn't sign up, you can ignore this email.",
  });
}

/** Sent when someone signs up with an email that already has an account. */
export function accountExistsMail(
  to: string,
  name: string,
  loginUrl: string,
  resetUrl: string,
): Mail {
  return layout({
    to,
    subject: "You already have an Antenatogram account",
    greetingName: name,
    paragraphs: [
      "Someone tried to create an Antenatogram account with this email address, but you already have one.",
      `If it was you, log in at ${loginUrl}. If you've forgotten your password, you can reset it at ${resetUrl}.`,
    ],
    footer: "If it wasn't you, you can ignore this email. Your account hasn't changed.",
  });
}

export function resetPasswordMail(to: string, name: string, url: string): Mail {
  return layout({
    to,
    subject: "Reset your Antenatogram password",
    greetingName: name,
    paragraphs: ["We received a request to reset your password."],
    action: { label: "Choose a new password", url },
    footer:
      "This link expires in 1 hour and works once. If you didn't ask for it, you can ignore this email; your password hasn't changed.",
  });
}

export function passwordChangedMail(to: string, name: string, resetUrl: string): Mail {
  return layout({
    to,
    subject: "Your Antenatogram password was changed",
    greetingName: name,
    paragraphs: [
      "Your password was just changed, and you've been logged out on your other devices.",
      `If this wasn't you, reset your password straight away at ${resetUrl}.`,
    ],
    footer: "You're receiving this because it's about the security of your account.",
  });
}
