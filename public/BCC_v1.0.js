// Bernd's Cookie Consent (BCC) - Dynamic JS Injection
// Inserts markup, styles, and behavior without requiring HTML in <head>.

(function () {
  var COLORS = {
    popupBackground: '#ffffff',
    popupBorder: '#123722',
    text: '#000000',
    link: '#000000',
    sliderBackground: '#ccc',
    sliderKnob: '#ffffff',
    accept: '#1c4984',
    textAccept: '#ffffff',
    acceptAll: '#123722',
    textAcceptAll: '#ffffff',
    declineBackground: '#e6e3d0',
    declineText: '#000000',
    shadow: 'rgba(0, 0, 0, 0.1)'
  };

  function injectStyles() {
    if (document.getElementById('bcc-styles')) return;
    var style = document.createElement('style');
    style.id = 'bcc-styles';
    style.textContent = `
  .cookie-popup {
    max-width: 600px;
    position: fixed;
    bottom: 68px;
    right: 20px;
    background: ${COLORS.popupBackground};
    border: 2px solid ${COLORS.popupBorder};
    padding: 15px 25px;
    box-shadow: 0 4px 8px ${COLORS.shadow};
    border-radius: 8px;
    z-index: 9999;
    font-family: Arial, sans-serif;
    color: ${COLORS.text};
  }

  .cookie-popup.hidden {
    display: none;
  }

  .cookie-content p {
    margin: 0 0 10px;
    font-size: 14px;
  }

  .cookie-content a {
    color: ${COLORS.link};
    text-decoration: none;
  }

  .cookie-options {
    display: flex;
    justify-content: space-between;
    margin-bottom: 10px;
    gap: 20px;
  }

  .cookie-column {
    display: flex;
    flex-direction: column;
  }

  .switch {
    position: relative;
    display: flex;
    align-items: center;
    gap: 10px;
    cursor: pointer;
    padding: 5px 0;
  }

  .switch input {
    opacity: 0;
    width: 0;
    height: 0;
  }

  .cookieslider {
    position: relative;
    display: inline-block;
    width: 34px;
    height: 20px;
    background: ${COLORS.sliderBackground};
    border-radius: 34px;
    transition: background 0.3s;
  }

  .cookieslider:before {
    content: "";
    position: absolute;
    width: 14px;
    height: 14px;
    background: ${COLORS.sliderKnob};
    border-radius: 50%;
    left: 3px;
    bottom: 3px;
    transition: transform 0.3s;
  }

  input:checked + .cookieslider {
    background: ${COLORS.accept};
  }

  input:checked + .cookieslider:before {
    transform: translateX(14px);
  }

  .cookie-buttons {
    display: flex;
    gap: 10px;
  }

  .btn {
    padding: 8px 15px;
    border: none;
    border-radius: 4px;
    cursor: pointer;
    font-family: Arial, sans-serif;
  }

  .btn.accept {
    background: ${COLORS.accept};
    color: ${COLORS.textAccept};
  }

  .btn.accept-all {
    background: ${COLORS.acceptAll};
    color: ${COLORS.textAcceptAll};
  }

  .btn.decline {
    background: ${COLORS.declineBackground};
    color: ${COLORS.declineText};
  }

  .btn.settings {
    position: fixed;
    bottom: 20px;
    left: 20px;
    background: ${COLORS.declineBackground};
    color: ${COLORS.text};
    border: 2px solid ${COLORS.popupBorder};
    z-index: 9999;
    font-family: Arial, sans-serif;
  }
`;
    document.head.appendChild(style);
  }

  function injectMarkup() {
    if (document.getElementById('cookieConsent')) return;
    var wrapper = document.createElement('div');
    wrapper.innerHTML = `
<div id="cookieConsent" class="cookie-popup hidden">
  <div class="cookie-content">
    <p>Wir verwenden Cookies, um Ihr Erlebnis auf unserer Website zu verbessern. Sie können auswählen, welche Kategorien Sie akzeptieren. Weitere Informationen finden Sie in unserer <a href="/agb-und-datenschutzerklarung#datenschutz">Datenschutzerklärung</a>.</p>
    <div class="cookie-options">
      <div class="cookie-column">
        <label class="switch"><input type="checkbox" id="necessaryCookies" checked disabled><span class="cookieslider"></span> Notwendig</label>
        <label class="switch"><input type="checkbox" id="preferenceCookies"><span class="cookieslider"></span> Präferenzen</label>
      </div>
      <div class="cookie-column">
        <label class="switch"><input type="checkbox" id="statisticsCookies"><span class="cookieslider"></span> Statistiken</label>
        <label class="switch"><input type="checkbox" id="marketingCookies"><span class="cookieslider"></span> Marketing</label>
      </div>
    </div>
    <div class="cookie-buttons">
      <button id="declineCookies" class="btn decline">Alle ablehnen</button>
      <button id="acceptSelectedCookies" class="btn accept">Auswahl akzeptieren</button>
      <button id="acceptAllCookies" class="btn accept-all">Alle akzeptieren</button>
    </div>
  </div>
</div>
<button id="openCookieSettings" class="btn settings">Cookie-Einstellungen</button>
`;
    while (wrapper.firstChild) {
      document.body.appendChild(wrapper.firstChild);
    }
  }

  function blockYouTubeEmbeds() {
    document.querySelectorAll('iframe[src*="youtube.com"], iframe[src*="youtu.be"]').forEach(function (iframe) {
      if (!iframe.getAttribute('data-src')) {
        iframe.setAttribute('data-src', iframe.src);
      }
      iframe.src = '';
    });
  }

  function loadYouTubeEmbeds() {
    document.querySelectorAll('iframe[data-src]').forEach(function (iframe) {
      iframe.src = iframe.getAttribute('data-src');
    });
  }

  function applyConsentEffects(consent) {
    if (!consent || consent.marketing !== true) {
      blockYouTubeEmbeds();
    } else {
      loadYouTubeEmbeds();
    }
  }

  function initUIAndLogic() {
    var cookiePopup = document.getElementById('cookieConsent');
    var acceptButton = document.getElementById('acceptSelectedCookies');
    var acceptAllButton = document.getElementById('acceptAllCookies');
    var declineButton = document.getElementById('declineCookies');
    var settingsButton = document.getElementById('openCookieSettings');

    var preferenceCheckbox = document.getElementById('preferenceCookies');
    var statisticsCheckbox = document.getElementById('statisticsCookies');
    var marketingCheckbox = document.getElementById('marketingCookies');

    var existingConsent = null;
    try {
      existingConsent = JSON.parse(localStorage.getItem('cookieConsent') || 'null');
    } catch (e) {
      existingConsent = null;
    }

    if (!existingConsent && !localStorage.getItem('cookieClosed')) {
      cookiePopup.classList.remove('hidden');
    }

    if (existingConsent) {
      preferenceCheckbox.checked = !!existingConsent.preferences;
      statisticsCheckbox.checked = !!existingConsent.statistics;
      marketingCheckbox.checked = !!existingConsent.marketing;
      applyConsentEffects(existingConsent);
    }

    acceptAllButton.addEventListener('click', function () {
      preferenceCheckbox.checked = true;
      statisticsCheckbox.checked = true;
      marketingCheckbox.checked = true;
      var consent = { necessary: true, preferences: true, statistics: true, marketing: true };
      localStorage.setItem('cookieConsent', JSON.stringify(consent));
      applyConsentEffects(consent);
      cookiePopup.classList.add('hidden');
    });

    acceptButton.addEventListener('click', function () {
      var consent = {
        necessary: true,
        preferences: preferenceCheckbox.checked,
        statistics: statisticsCheckbox.checked,
        marketing: marketingCheckbox.checked
      };
      localStorage.setItem('cookieConsent', JSON.stringify(consent));
      applyConsentEffects(consent);
      cookiePopup.classList.add('hidden');
    });

    declineButton.addEventListener('click', function () {
      preferenceCheckbox.checked = false;
      statisticsCheckbox.checked = false;
      marketingCheckbox.checked = false;
      var consent = { necessary: true };
      localStorage.setItem('cookieConsent', JSON.stringify(consent));
      applyConsentEffects(consent);
      cookiePopup.classList.add('hidden');
    });

    settingsButton.addEventListener('click', function () {
      cookiePopup.classList.toggle('hidden');
    });
  }

  function init() {
    injectStyles();
    injectMarkup();
    initUIAndLogic();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function() {
      setTimeout(init, 100);
    });
  } else {
    setTimeout(init, 100);
  }
})();
