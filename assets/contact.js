/* One place to set how people contact RippleSM.
   WHATSAPP empty = "Contact us" opens an email to EMAIL.
   To switch to WhatsApp, put the number in international format without "+" or spaces
   (e.g. "27821234567") and update the wording on the privacy page. */
(function () {
  const EMAIL = 'mia@ripplesm.com';
  const WHATSAPP = '';
  const MESSAGE = "Hi RippleSM, I'd like to chat about ads for my business.";
  const WA_ICON = 'M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.4.1-.2 0-.3 0-.5l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3Z';
  const text = encodeURIComponent(MESSAGE);
  document.querySelectorAll('.wa-link').forEach(a => {
    if (!WHATSAPP) {
      a.href = 'mailto:' + EMAIL + '?subject=' + encodeURIComponent('Ads for my business') + '&body=' + text;
      return;
    }
    a.href = 'https://wa.me/' + WHATSAPP + '?text=' + text; a.target = '_blank'; a.rel = 'noopener';
    const icon = a.querySelector('.wa-ico path'); if (icon) icon.setAttribute('d', WA_ICON);
  });
})();
