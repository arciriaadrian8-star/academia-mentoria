/* MakeDrop COD · funciones del tema: galería, variantes, cantidad y barra fija de compra. */
(function () {
  'use strict';

  // ---------- Galería: miniaturas que llevan a la foto ----------
  document.querySelectorAll('[data-thumb]').forEach(function (thumb) {
    thumb.addEventListener('click', function () {
      var slide = document.getElementById(thumb.getAttribute('data-thumb'));
      if (!slide) return;
      var gallery = slide.parentElement;
      gallery.scrollTo({ left: slide.offsetLeft - gallery.offsetLeft, behavior: 'smooth' });
      thumb.parentElement.querySelectorAll('[data-thumb]').forEach(function (t) { t.removeAttribute('aria-current'); });
      thumb.setAttribute('aria-current', 'true');
    });
  });

  // ---------- Cantidad ----------
  document.querySelectorAll('[data-qty]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var input = btn.parentElement.querySelector('input');
      var next = Math.max(1, (parseInt(input.value, 10) || 1) + parseInt(btn.getAttribute('data-qty'), 10));
      input.value = next;
    });
  });

  // ---------- Variantes: actualiza la variante elegida y el precio ----------
  document.querySelectorAll('[data-variant-picker]').forEach(function (picker) {
    var section = picker.closest('[data-section]');
    var variantsEl = picker.querySelector('[data-variants]');
    if (!section || !variantsEl) return;
    var variants = JSON.parse(variantsEl.textContent);
    var sectionId = section.getAttribute('data-section');

    picker.addEventListener('change', function () {
      var selected = [];
      picker.querySelectorAll('fieldset').forEach(function (fs, i) {
        var checked = fs.querySelector('input:checked');
        selected[i] = checked ? checked.value : null;
        var label = fs.querySelector('[data-option-value]');
        if (label && checked) label.textContent = checked.value;
      });
      var variant = variants.find(function (v) {
        return v.options.every(function (opt, i) { return opt === selected[i]; });
      });
      var buttons = section.querySelectorAll('[data-buy-button], [data-add-only]');
      var stickyBtn = document.querySelector('[data-sticky-button]');
      if (!variant) {
        buttons.forEach(function (b) { b.disabled = true; });
        if (stickyBtn) stickyBtn.disabled = true;
        return;
      }
      var idInput = section.querySelector('[data-variant-id]');
      if (idInput) idInput.value = variant.id;
      buttons.forEach(function (b) { b.disabled = !variant.available; });
      if (stickyBtn) stickyBtn.disabled = !variant.available;
      var label = section.querySelector('[data-buy-label]');
      if (label) label.textContent = variant.available ? label.getAttribute('data-label') || label.textContent : 'Agotado';

      var url = new URL(window.location.href);
      url.searchParams.set('variant', variant.id);
      window.history.replaceState({}, '', url.toString());

      // El precio se vuelve a dibujar en Shopify para respetar el formato de moneda de la tienda.
      fetch(section.getAttribute('data-product-url') + '?variant=' + variant.id + '&section_id=' + sectionId)
        .then(function (r) { return r.text(); })
        .then(function (html) {
          var doc = new DOMParser().parseFromString(html, 'text/html');
          var fresh = doc.querySelector('[data-price-wrapper]');
          var current = section.querySelector('[data-price-wrapper]');
          if (fresh && current) current.innerHTML = fresh.innerHTML;
          var freshSticky = doc.querySelector('[data-sticky-price]');
          var sticky = document.querySelector('[data-sticky-price]');
          if (freshSticky && sticky) sticky.textContent = freshSticky.textContent;
        })
        .catch(function () {});

      if (variant.featured_media) {
        var slide = document.getElementById('Slide-' + sectionId + '-' + variant.featured_media.id);
        if (slide) slide.parentElement.scrollTo({ left: slide.offsetLeft - slide.parentElement.offsetLeft, behavior: 'smooth' });
      }
    });
  });

  // Guarda el texto original del botón para restaurarlo al cambiar de variante.
  document.querySelectorAll('[data-buy-label]').forEach(function (el) {
    if (el.textContent.trim() !== 'Agotado') el.setAttribute('data-label', el.textContent.trim());
  });

  // ---------- Barra fija de compra (celular) ----------
  var sticky = document.querySelector('[data-sticky-buy]');
  var buyButton = document.querySelector('[data-buy-button]');
  if (sticky) {
    var target = buyButton || document.querySelector('.product__info');
    if ('IntersectionObserver' in window && target) {
      new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          var past = !entry.isIntersecting && entry.boundingClientRect.top < 0;
          sticky.classList.toggle('is-visible', past);
        });
      }).observe(target);
    }
    var stickyButton = sticky.querySelector('[data-sticky-button]');
    if (stickyButton) {
      stickyButton.addEventListener('click', function () {
        // Si hay un formulario contra entrega de una app (por ejemplo Releasit), lleva al cliente hasta él.
        var appForm = document.querySelector('.product__info .shopify-app-block');
        if (appForm) {
          appForm.scrollIntoView({ behavior: 'smooth', block: 'center' });
          var appButton = appForm.querySelector('button');
          if (appButton) appButton.click();
          return;
        }
        if (buyButton) buyButton.click();
      });
    }
  }
})();
