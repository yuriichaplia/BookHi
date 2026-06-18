export function setFlash(req, type, message) {
  req.session.flash = { type, message };
}

export function consumeFlash(req) {
  const flash = req.session?.flash ?? null;
  if (req.session) {
    delete req.session.flash;
  }
  return flash;
}
