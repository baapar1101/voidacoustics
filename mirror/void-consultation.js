(() => {
  'use strict';
  const init = () => {
    if (document.getElementById('void-consultation')) return;
    const fa = document.documentElement.lang.startsWith('fa');
    const copy = fa ? {
      trigger: 'مشاوره پروژه و خرید', eyebrow: 'صدای متناسب با فضای شما', title: 'از ایده تا تجربهٔ صدا',
      description: 'برای طراحی و اجرای پروژه یا انتخاب و خرید تجهیزات، نام و شماره‌تان را بگذارید تا با شما تماس بگیریم.',
      name: 'نام و نام خانوادگی', mobile: 'شماره موبایل', project: 'فضای پروژه شما چیست؟', optional: 'اختیاری',
      submit: 'درخواست تماس و مشاوره', sending: 'در حال ثبت درخواست…', close: 'بستن فرم مشاوره',
      privacy: 'با ثبت درخواست، با تماس تیم وید برای مشاوره موافقت می‌کنید. اطلاعات شما فقط برای پیگیری همین درخواست استفاده می‌شود.',
      success: 'درخواست شما با موفقیت ثبت شد.', followup: 'تیم وید برای بررسی پروژه یا راهنمایی خرید با شما تماس می‌گیرد.',
      error: 'ارسال درخواست انجام نشد. دوباره تلاش کنید یا با ۰۹۹۰۱۰۴۶۵۹۶ تماس بگیرید.',
      invalid: 'نام خود و یک شماره موبایل معتبر ایران وارد کنید.', done: 'متوجه شدم',
      options: ['مسکونی', 'اداری', 'تجاری و فروشگاهی', 'تفریحی و فرهنگی', 'هتل و رستوران', 'خرید تجهیزات', 'سایر']
    } : {
      trigger: 'Project & purchase advice', eyebrow: 'Sound shaped around your space', title: 'Bring your sound to life',
      description: 'Planning a project or choosing equipment? Leave your name and mobile number and our team will call you.',
      name: 'Full name', mobile: 'Iranian mobile number', project: 'What is your project?', optional: 'Optional',
      submit: 'Request a consultation', sending: 'Sending your request…', close: 'Close consultation form',
      privacy: 'By submitting, you agree to a consultation call from Void. Your details are used only to follow up on this request.',
      success: 'Your request has been registered.', followup: 'Our team will call you to discuss your project or equipment needs.',
      error: 'We could not send your request. Please try again or call +989901046596.',
      invalid: 'Please enter your name and a valid Iranian mobile number.', done: 'Done',
      options: ['Residential', 'Office', 'Commercial & retail', 'Leisure & culture', 'Hotels & restaurants', 'Equipment purchase', 'Other']
    };
    const values = ['residential', 'office', 'commercial', 'leisure', 'hospitality', 'purchase', 'other'];
    const errorCopy = fa ? {
      invalid_form: 'لطفاً نام و شماره موبایل را بررسی کنید.',
      delivery_unconfirmed: 'اطلاعات درخواست شما روی سرور ذخیره شده، اما ارسال پیامک هنوز تأیید نشده است. برای پیگیری فوری با ۰۹۹۰۱۰۴۶۵۹۶ تماس بگیرید.',
      phone_cooldown: 'برای این شماره در ۱۰ دقیقهٔ گذشته درخواستی ثبت شده است. لطفاً کمی بعد دوباره تلاش کنید.',
      rate_limited: 'تعداد تلاش‌ها زیاد شده است. لطفاً یک ساعت بعد دوباره تلاش کنید یا تماس بگیرید.',
      daily_limit: 'ظرفیت ثبت آنلاین امروز تکمیل شده است. لطفاً با ۰۹۹۰۱۰۴۶۵۹۶ تماس بگیرید.',
      temporarily_busy: 'در حال پردازش درخواست دیگری هستیم. لطفاً چند لحظه بعد دوباره ثبت کنید.',
      network: 'ارتباط با سرور برقرار نشد. اطلاعات واردشده حفظ شده است؛ اتصال اینترنت را بررسی و دوباره تلاش کنید.'
    } : {
      invalid_form: 'Please check your name and mobile number.',
      delivery_unconfirmed: 'Your details were saved, but the SMS has not been confirmed. For urgent help, call +989901046596.',
      phone_cooldown: 'A request for this number was registered in the last 10 minutes. Please try again later.',
      rate_limited: 'Too many attempts. Please try again in an hour or call us.',
      daily_limit: 'Online requests have reached today’s limit. Please call +989901046596.',
      temporarily_busy: 'Another request is being processed. Please try again in a few moments.',
      network: 'Could not connect to the server. Your entries are still here; check your connection and try again.'
    };
    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'void-consult-trigger';
    trigger.setAttribute('aria-haspopup', 'dialog');
    trigger.setAttribute('aria-controls', 'void-consultation');
    trigger.innerHTML = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 5h16v11H9l-5 4V5Z"/><path d="M8 9h8M8 12h5"/></svg><span></span>';
    trigger.querySelector('span').textContent = copy.trigger;
    const dialog = document.createElement('dialog');
    dialog.id = 'void-consultation';
    dialog.className = 'void-consult-dialog';
    dialog.dir = fa ? 'rtl' : 'ltr';
    dialog.setAttribute('aria-labelledby', 'void-consult-title');
    dialog.setAttribute('aria-describedby', 'void-consult-description');
    dialog.innerHTML = `
      <div class="void-consult-panel">
        <button class="void-consult-close" type="button" aria-label="${copy.close}">×</button>
        <div class="void-consult-intro"><span class="void-consult-eyebrow">VOID / ${copy.eyebrow}</span>
          <h2 id="void-consult-title">${copy.title}</h2><p id="void-consult-description">${copy.description}</p></div>
        <form class="void-consult-form">
          <label class="void-consult-field">${copy.name}<input name="name" autocomplete="name" required minlength="2" maxlength="80" placeholder="${fa ? 'نام شما' : 'Your name'}"></label>
          <label class="void-consult-field">${copy.mobile}<input name="mobile" type="tel" inputmode="tel" autocomplete="tel" required maxlength="20" dir="ltr" placeholder="0912 345 6789"></label>
          <fieldset class="void-consult-project"><legend>${copy.project} <small>(${copy.optional})</small></legend>
            <div class="void-consult-choices">${values.map((value, i) => `<label><input type="radio" name="project" value="${value}"><span>${copy.options[i]}</span></label>`).join('')}</div>
          </fieldset>
          <div class="void-consult-trap" aria-hidden="true"><label>Website<input name="website" tabindex="-1" autocomplete="off"></label></div>
          <p class="void-consult-status" role="status" aria-live="polite"></p>
          <button class="void-consult-submit" type="submit">${copy.submit}<span aria-hidden="true">↗</span></button>
          <p class="void-consult-privacy">${copy.privacy}</p>
        </form>
        <div class="void-consult-success" hidden><span aria-hidden="true">✓</span><h3>${copy.success}</h3><p>${copy.followup}</p><button type="button" class="void-consult-submit">${copy.done}</button></div>
      </div>`;
    document.body.append(trigger, dialog);
    const form = dialog.querySelector('form');
    const status = dialog.querySelector('.void-consult-status');
    const submit = form.querySelector('[type="submit"]');
    const success = dialog.querySelector('.void-consult-success');
    let returnFocus = trigger;
    let requestId;
    let pending = false;
    const open = (source = trigger) => {
      if (dialog.open) return;
      returnFocus = source;
      dialog.showModal();
      document.documentElement.classList.add('void-consult-open');
    };
    const close = () => { if (!pending) dialog.close(); };
    trigger.addEventListener('click', () => open());
    dialog.querySelector('.void-consult-close').addEventListener('click', close);
    success.querySelector('button').addEventListener('click', close);
    dialog.addEventListener('click', (event) => { if (event.target === dialog) close(); });
    dialog.addEventListener('cancel', (event) => { if (pending) event.preventDefault(); });
    dialog.addEventListener('close', () => { document.documentElement.classList.remove('void-consult-open'); returnFocus?.focus(); });
    document.addEventListener('click', (event) => {
      const source = event.target.closest('a[href="#consultation"], [data-void-consultation]');
      if (source) { event.preventDefault(); open(source); }
    });
    const normalizePhone = (value) => value.replace(/[۰-۹]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[\s()-]/g, '').replace(/^(?:\+98|0098|98)(9\d{9})$/, '0$1');
    form.addEventListener('input', () => { if (!pending) requestId = undefined; });
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (pending) return;
      const fields = new FormData(form);
      const name = fields.get('name').trim();
      const mobile = normalizePhone(fields.get('mobile'));
      if (name.length < 2 || !/^09\d{9}$/.test(mobile)) { status.textContent = copy.invalid; return; }
      requestId ||= crypto.randomUUID();
      pending = true;
      submit.disabled = true;
      dialog.querySelector('.void-consult-close').disabled = true;
      status.textContent = copy.sending;
      try {
        const response = await fetch('/api/consultation', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name, mobile, project: fields.get('project') || '', website: fields.get('website'), requestId }),
          signal: AbortSignal.timeout(25000)
        });
        let result;
        try { result = await response.json(); } catch { throw new Error('network'); }
        if (!response.ok || result.ok !== true) throw new Error(result.code || 'not_sent');
        form.hidden = true;
        success.hidden = false;
        success.querySelector('button').focus();
      } catch (error) {
        status.textContent = errorCopy[error.message] || (error instanceof TypeError || error.name === 'TimeoutError' ? errorCopy.network : copy.error);
      } finally {
        pending = false;
        submit.disabled = false;
        dialog.querySelector('.void-consult-close').disabled = false;
      }
    });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
