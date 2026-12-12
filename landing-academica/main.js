const contactNumber = '593960957348';

function openDialog(dialog, event) {
  if (typeof dialog?.showModal !== 'function' || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) {
    return false;
  }
  event.preventDefault();
  dialog.showModal();
  return true;
}

document.querySelectorAll('[data-dialog]').forEach(link => {
  link.addEventListener('click', event => {
    openDialog(document.getElementById(link.dataset.dialog), event);
  });
});

document.querySelectorAll('dialog').forEach(dialog => {
  dialog.addEventListener('click', event => {
    if (event.target === dialog || event.target.closest('[data-close-dialog]')) {
      dialog.close();
    }
  });
});

const lightbox = document.getElementById('lightbox');
const lightboxImage = document.getElementById('lightbox__img');

document.querySelectorAll('.portfolio__item').forEach(link => {
  link.addEventListener('click', event => {
    if (openDialog(lightbox, event)) {
      lightboxImage.alt = link.querySelector('img').alt;
      lightboxImage.src = link.href;
    }
  });
});

lightbox.addEventListener('close', () => {
  if (!lightbox.open) {
    lightboxImage.removeAttribute('src');
  }
});

const form = document.getElementById('calcForm');
const service = document.getElementById('calc-tipo');
const quantity = document.getElementById('calc-paginas');
const reportPages = document.getElementById('calc-informe');
const complexity = document.getElementById('calc-complejidad');
const deadline = document.getElementById('calc-urgencia');
const result = document.getElementById('calc-precio');
const quantityGroup = document.getElementById('grp-paginas');
const reportGroup = document.getElementById('grp-informe');
const quantityLabel = document.getElementById('lbl-paginas');
const quoteLinks = form.querySelectorAll('[data-quote-contact]');

const quantityLabels = {
  ensayo: 'Páginas del documento',
  diapositivas: 'Número de diapositivas',
  diapositivas_informe: 'Número de diapositivas',
  examen_seb: 'Cantidad de exámenes',
};

function readQuantity(input) {
  const minimum = Number(input.min);
  const value = Number.isFinite(input.valueAsNumber) ? Math.trunc(input.valueAsNumber) : minimum;
  return Math.min(Number(input.max), Math.max(minimum, value));
}

function estimatePrice(type, units, pages, surcharge) {
  let price;
  switch (type) {
    case 'infografia':
      price = Math.min(8, 5 + surcharge);
      break;
    case 'diapositivas':
      price = Math.min(12, 8 + Math.max(0, units - 20) * 0.5 + surcharge);
      break;
    case 'diapositivas_informe': {
      const total = units + pages;
      price = total > 50 ? 12 + total - 50 + surcharge : Math.min(15, 12 + surcharge);
      break;
    }
    case 'examen_seb':
      price = Math.floor(units / 5) * 10 + (units % 5) * 2.5 + surcharge;
      break;
    default:
      price = units > 100 ? 35 : Math.min(18, 5 + Math.max(0, units - 3) * 0.15 + surcharge);
  }
  return Math.round(price * 2) / 2;
}

function syncQuote(fixInputs = false) {
  const type = service.value;
  const isSlides = type === 'diapositivas' || type === 'diapositivas_informe';
  const hasReport = type === 'diapositivas_informe';
  const hasQuantity = type !== 'infografia';

  quantity.min = isSlides ? '6' : '1';
  quantityGroup.hidden = quantity.disabled = !hasQuantity;
  reportGroup.hidden = reportPages.disabled = !hasReport;
  if (hasQuantity) {
    quantityLabel.textContent = quantityLabels[type];
  }

  const units = readQuantity(quantity);
  const pages = readQuantity(reportPages);
  if (fixInputs) {
    if (hasQuantity) quantity.value = String(units);
    if (hasReport) reportPages.value = String(pages);
  }

  const surcharge = (complexity.value === 'alta' ? 2 : 0) + (deadline.value === 'urgente' ? 2 : 0);
  const price = '$' + estimatePrice(type, units, pages, surcharge).toFixed(2);
  if (result.textContent !== '≈ ' + price) {
    result.textContent = '≈ ' + price;
  }

  const message = [
    'Hola, quiero cotizar un servicio de AcadPro.',
    'Servicio: ' + service.selectedOptions[0].text,
  ];
  if (hasQuantity) message.push(quantityLabels[type] + ': ' + units);
  if (hasReport) message.push('Páginas del informe: ' + pages);
  message.push('Complejidad: ' + complexity.selectedOptions[0].text);
  message.push('Plazo: ' + deadline.selectedOptions[0].text);
  message.push('Estimado: ' + price + ' USD. ¿Me confirman disponibilidad?');

  const text = encodeURIComponent(message.join('\n'));
  quoteLinks.forEach(link => {
    link.href = 'https://wa.me/' + (link.dataset.quoteContact || contactNumber) + '?text=' + text;
  });
}

form.addEventListener('input', () => syncQuote());
form.addEventListener('change', () => syncQuote(true));
form.addEventListener('submit', event => {
  event.preventDefault();
  syncQuote(true);
  quoteLinks[0].click();
});

quoteLinks.forEach(link => link.addEventListener('click', () => syncQuote(true)));
syncQuote(true);
