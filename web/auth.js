let authMode = 'login';
let authReturnPage = '';
let pendingResetToken = '';

const roleLabels = {
  candidate: 'Ứng viên / Freelancer',
  employer: 'Nhà tuyển dụng',
  both: 'Ứng viên & Nhà tuyển dụng',
  admin: 'Quản trị BPE',
};

const googleSvg = '<svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92a8.78 8.78 0 0 0 2.68-6.62z"/><path fill="#34A853" d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.8.54-1.83.86-3.04.86-2.34 0-4.33-1.58-5.04-3.7H.96v2.33A9 9 0 0 0 9 18z"/><path fill="#FBBC05" d="M3.96 10.72a5.4 5.4 0 0 1 0-3.44V4.95H.96a9 9 0 0 0 0 8.1l3-2.33z"/><path fill="#EA4335" d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.59A8.96 8.96 0 0 0 9 0 9 9 0 0 0 .96 4.95l3 2.33C4.67 5.16 6.66 3.58 9 3.58z"/></svg>';

const authIcons = {
  logo: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="7" width="18" height="13" rx="3"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M3 13h18"/></svg>',
  briefcase: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"/></svg>',
  building: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 21h18"/><path d="M5 21V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16"/><path d="M9 8h2M13 8h2M9 12h2M13 12h2M10 21v-5h4v5"/></svg>',
  layers: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 12 12 17 22 12"/><polyline points="2 17 12 22 22 17"/></svg>',
  shield: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>',
  check: '<svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3.5 8.5 6.5 11.5 12.5 4.5"/></svg>',
  eye: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/></svg>',
  eyeOff: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.94 17.94A10.9 10.9 0 0 1 12 19c-6.5 0-10-7-10-7a18.5 18.5 0 0 1 5.06-5.94"/><path d="M9.9 4.24A10.6 10.6 0 0 1 12 4c6.5 0 10 7 10 7a18.5 18.5 0 0 1-2.16 3.19"/><path d="M14.12 14.12a3 3 0 1 1-4.24-4.24"/><line x1="2" y1="2" x2="22" y2="22"/></svg>',
  arrowLeft: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/></svg>',
  alert: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>',
};

function isSignedIn() {
  return Boolean(data && data.authenticated && data.user);
}

function userPerms() {
  if (!isSignedIn()) return { candidate: true, employer: true, admin: false };
  return data.user.permissions || { candidate: true, employer: true, admin: Boolean(data.isAdmin) };
}

function syncRoleNav() {
  const perms = userPerms();
  const signed = isSignedIn();
  document.body.classList.toggle('is-authed', signed);
  const navLinks = document.getElementById('nav-links');
  if (navLinks) {
    navLinks.hidden = !signed;
    if (!signed) navLinks.classList.remove('is-open');
  }
  const navBurger = document.querySelector('header .nav-burger');
  if (navBurger) {
    navBurger.hidden = !signed;
    if (!signed) navBurger.setAttribute('aria-expanded', 'false');
  }
  const postBtn = document.querySelector('header nav button[data-view="post"]');
  const bizBtn = document.querySelector('header nav button[data-view="business"]');
  if (postBtn) postBtn.hidden = !signed || !perms.employer;
  if (bizBtn) bizBtn.hidden = !signed || !perms.employer;
}

function renderAuthNav() {
  const nav = document.querySelector('#auth-nav');
  if (!nav) return;
  syncRoleNav();
  if (isSignedIn()) {
    const u = data.user;
    nav.innerHTML =
      '<button type="button" class="auth-user" data-open-account title="Mở trang cá nhân">' +
        esc(u.name || u.email) + ' <span class="role-pill">' + esc(roleLabels[u.role] || u.role) + '</span>' +
      '</button>' +
      (data.isAdmin ? '<a class="auth-link" href="/admin/">Quản trị</a>' : '') +
      '<button type="button" data-logout>Đăng xuất</button>';
  } else {
    nav.innerHTML =
      '<button type="button" data-open-auth="login">Đăng nhập</button>' +
      '<button type="button" class="primary" data-open-auth="register">Đăng ký</button>';
  }
}

function googleButtonHtml() {
  if (!data || !data.googleAuthEnabled) return '';
  return '<a class="google-btn" href="/api/oauth/google.php">' + googleSvg + '<span>Tiếp tục với Google (Gmail)</span></a><div class="auth-sep"><span>hoặc dùng Email</span></div>';
}

function authBrandPanelHtml() {
  return (
    '<aside class="auth-brand-panel" aria-label="Giới thiệu JobLink">' +
      '<div>' +
        '<div class="auth-brand-mark">' +
          '<span class="auth-brand-logo">' + authIcons.logo + '</span>' +
          '<span class="auth-brand-name">JobLink</span>' +
          '<span class="auth-bpe-tag">BPE</span>' +
        '</div>' +
        '<h2>Kết nối nhân lực chuyên môn và dự án thực tế</h2>' +
        '<p class="auth-brand-lead">Nền tảng việc làm tự do đa ngành giúp ứng viên và doanh nghiệp làm việc minh bạch, nhanh chóng.</p>' +
        '<ul class="auth-highlights">' +
          '<li class="auth-highlight">' +
            '<span class="auth-hl-icon">' + authIcons.briefcase + '</span>' +
            '<div class="auth-hl-text"><strong>Dự án &amp; báo giá minh bạch</strong><span>Tiếp cận việc làm theo dự án, bán thời gian hoặc tư vấn chuyên môn.</span></div>' +
          '</li>' +
          '<li class="auth-highlight">' +
            '<span class="auth-hl-icon">' + authIcons.layers + '</span>' +
            '<div class="auth-hl-text"><strong>Linh hoạt hai vai trò</strong><span>Chuyển đổi dễ dàng giữa Ứng viên / Freelancer và Nhà tuyển dụng.</span></div>' +
          '</li>' +
          '<li class="auth-highlight">' +
            '<span class="auth-hl-icon">' + authIcons.shield + '</span>' +
            '<div class="auth-hl-text"><strong>Bảo mật tài khoản chuẩn mực</strong><span>Hỗ trợ đăng nhập Google, xác thực email và kiểm soát phiên thiết bị.</span></div>' +
          '</li>' +
        '</ul>' +
      '</div>' +
      '<div class="auth-brand-foot">' + authIcons.shield + '<span>Hệ sinh thái BPE · Giao diện 100% tiếng Việt</span></div>' +
    '</aside>'
  );
}

function roleSelectorHtml(selectedRole) {
  const current = selectedRole || 'candidate';
  const items = [
    { value: 'candidate', icon: authIcons.briefcase, title: 'Ứng viên / Freelancer', desc: 'Tìm việc, gửi hồ sơ và chào giá' },
    { value: 'employer', icon: authIcons.building, title: 'Nhà tuyển dụng / Doanh nghiệp', desc: 'Đăng việc, tuyển dụng nhân sự' },
    { value: 'both', icon: authIcons.layers, title: 'Cả hai', desc: 'Vừa nhận việc vừa thuê người' },
  ];
  return (
    '<fieldset class="role-fieldset">' +
      '<legend>Vai trò sử dụng</legend>' +
      '<div class="role-grid">' +
        items.map(item => {
          const checked = item.value === current;
          return (
            '<label class="role-card' + (checked ? ' is-selected' : '') + '">' +
              '<input type="radio" name="role" value="' + item.value + '"' + (checked ? ' checked' : '') + '>' +
              '<span class="role-card-icon">' + item.icon + '</span>' +
              '<span class="role-card-body">' +
                '<span class="role-card-title">' + item.title + '</span>' +
                '<span class="role-card-desc">' + item.desc + '</span>' +
              '</span>' +
              '<span class="role-card-check" aria-hidden="true">' + authIcons.check + '</span>' +
            '</label>'
          );
        }).join('') +
      '</div>' +
    '</fieldset>'
  );
}

function passwordRulesHtml(rulesId) {
  return (
    '<ul class="pw-rules" id="' + rulesId + '" data-pw-rules aria-live="polite">' +
      '<li class="pw-rule" data-rule="len"><span class="pw-rule-dot" aria-hidden="true">' + authIcons.check + '</span><span>Tối thiểu 8 ký tự</span></li>' +
      '<li class="pw-rule" data-rule="mix"><span class="pw-rule-dot" aria-hidden="true">' + authIcons.check + '</span><span>Gồm cả chữ cái và chữ số</span></li>' +
    '</ul>'
  );
}

function passwordFieldHtml(opts) {
  const rulesId = opts.showRules ? 'pw-rules-' + opts.name : '';
  return (
    '<label>' + esc(opts.label) +
      '<div class="pw-wrap">' +
        '<input name="' + esc(opts.name) + '" type="password" required' +
          (opts.minlength ? ' minlength="' + opts.minlength + '"' : '') +
          ' maxlength="128" autocomplete="' + esc(opts.autocomplete || 'current-password') + '"' +
          (opts.placeholder ? ' placeholder="' + esc(opts.placeholder) + '"' : '') +
          (opts.showRules ? ' data-pw-input aria-describedby="' + rulesId + '"' : '') +
        '>' +
        '<button type="button" class="pw-toggle" data-pw-toggle aria-label="Hiện mật khẩu" aria-pressed="false">' + authIcons.eye + '</button>' +
      '</div>' +
    '</label>' +
    (opts.showRules ? passwordRulesHtml(rulesId) : '')
  );
}

function isStrongPassword(val) {
  return typeof val === 'string' && val.length >= 8 && val.length <= 128 && /[A-Za-z]/.test(val) && /\d/.test(val);
}

function updatePasswordRules(input) {
  const form = input.closest('form');
  if (!form) return;
  const rulesBox = form.querySelector('[data-pw-rules]');
  if (!rulesBox) return;
  const val = input.value || '';
  const hasLen = val.length >= 8 && val.length <= 128;
  const hasMix = /[A-Za-z]/.test(val) && /\d/.test(val);
  const lenEl = rulesBox.querySelector('[data-rule="len"]');
  const mixEl = rulesBox.querySelector('[data-rule="mix"]');
  if (lenEl) {
    lenEl.classList.toggle('is-valid', hasLen);
    lenEl.classList.toggle('is-invalid', val.length > 0 && !hasLen);
  }
  if (mixEl) {
    mixEl.classList.toggle('is-valid', hasMix);
    mixEl.classList.toggle('is-invalid', val.length > 0 && !hasMix);
  }
}

function showAuthAlert(scope, message, isSuccess) {
  const alertEl = (scope && scope.querySelector('[data-auth-alert]')) || document.querySelector('[data-auth-alert]');
  if (!alertEl) return;
  if (!message) {
    alertEl.innerHTML = '';
    alertEl.classList.remove('is-success');
    return;
  }
  alertEl.classList.toggle('is-success', Boolean(isSuccess));
  alertEl.innerHTML = (isSuccess ? authIcons.shield : authIcons.alert) + '<span>' + esc(message) + '</span>';
}

function authFormPanelHtml() {
  if (authMode === 'forgot') {
    return (
      '<div class="auth-form-panel">' +
        '<div class="auth-head">' +
          '<h1>Quên mật khẩu</h1>' +
          '<p>Nhập email đã đăng ký để nhận liên kết đặt lại mật khẩu (hiệu lực 15 phút).</p>' +
        '</div>' +
        '<div class="auth-alert" data-auth-alert role="alert" aria-live="polite"></div>' +
        '<form class="auth-form" data-auth-form="forgotPassword">' +
          '<label>Email<input name="email" type="email" required maxlength="150" autocomplete="email" placeholder="ten@congty.vn"></label>' +
          '<button class="auth-submit primary" type="submit">Gửi liên kết đặt lại</button>' +
        '</form>' +
        '<div class="auth-foot">' +
          '<button type="button" class="auth-text-btn" data-auth-tab="login">' + authIcons.arrowLeft + '<span>Quay lại đăng nhập</span></button>' +
        '</div>' +
      '</div>'
    );
  }
  if (authMode === 'reset') {
    return (
      '<div class="auth-form-panel">' +
        '<div class="auth-head">' +
          '<h1>Đặt lại mật khẩu mới</h1>' +
          '<p>Tạo mật khẩu mới an toàn cho tài khoản JobLink của bạn.</p>' +
        '</div>' +
        '<div class="auth-alert" data-auth-alert role="alert" aria-live="polite"></div>' +
        '<form class="auth-form" data-auth-form="resetPassword">' +
          '<input type="hidden" name="token" value="' + esc(pendingResetToken) + '">' +
          passwordFieldHtml({ label: 'Mật khẩu mới', name: 'password', minlength: 8, autocomplete: 'new-password', placeholder: 'Tối thiểu 8 ký tự (chữ và số)', showRules: true }) +
          passwordFieldHtml({ label: 'Nhập lại mật khẩu mới', name: 'passwordConfirm', minlength: 8, autocomplete: 'new-password', placeholder: 'Nhập lại mật khẩu mới' }) +
          '<button class="auth-submit primary" type="submit">Lưu mật khẩu mới</button>' +
        '</form>' +
        '<div class="auth-foot">' +
          '<button type="button" class="auth-text-btn" data-auth-tab="login">' + authIcons.arrowLeft + '<span>Quay lại đăng nhập</span></button>' +
        '</div>' +
      '</div>'
    );
  }
  const isReg = authMode === 'register';
  return (
    '<div class="auth-form-panel">' +
      '<div class="auth-head">' +
        '<h1>' + (isReg ? 'Đăng ký tài khoản JobLink' : 'Đăng nhập JobLink') + '</h1>' +
        '<p>Xem công khai việc làm, hồ sơ và cộng đồng. Đăng nhập để đăng tin, lưu việc, chào giá hoặc gửi hồ sơ.</p>' +
      '</div>' +
      '<div class="auth-tabs" role="tablist" aria-label="Chọn chế độ xác thực">' +
        '<button type="button" role="tab" aria-selected="' + (!isReg) + '" data-auth-tab="login">Đăng nhập</button>' +
        '<button type="button" role="tab" aria-selected="' + isReg + '" data-auth-tab="register">Đăng ký mới</button>' +
      '</div>' +
      '<div class="auth-alert" data-auth-alert role="alert" aria-live="polite"></div>' +
      googleButtonHtml() +
      '<form class="auth-form" data-auth-form="' + authMode + '">' +
        (isReg ? '<label>Họ và tên<input name="name" required maxlength="100" autocomplete="name" placeholder="Nguyễn Văn A"></label>' : '') +
        (isReg ? roleSelectorHtml('candidate') : '') +
        '<label>Email<input name="email" type="email" required maxlength="150" autocomplete="email" placeholder="ten@congty.vn"></label>' +
        passwordFieldHtml({
          label: 'Mật khẩu',
          name: 'password',
          minlength: 8,
          autocomplete: isReg ? 'new-password' : 'current-password',
          placeholder: isReg ? 'Tối thiểu 8 ký tự (chữ và số)' : 'Nhập mật khẩu',
          showRules: isReg,
        }) +
        (isReg ? passwordFieldHtml({ label: 'Nhập lại mật khẩu', name: 'passwordConfirm', minlength: 8, autocomplete: 'new-password', placeholder: 'Nhập lại mật khẩu' }) : '') +
        '<button class="auth-submit primary" type="submit">' + (isReg ? 'Tạo tài khoản' : 'Đăng nhập') + '</button>' +
      '</form>' +
      '<div class="auth-foot">' +
        (!isReg ? '<button type="button" class="auth-text-btn" data-auth-tab="forgot">Quên mật khẩu?</button>' : '') +
        '<button type="button" class="auth-text-btn is-muted" data-auth-back>' + authIcons.arrowLeft + '<span>Quay lại xem công khai</span></button>' +
      '</div>' +
    '</div>'
  );
}

function renderAuthScreen(msg) {
  if (msg !== undefined) notice.textContent = msg;
  screen.innerHTML = '<section class="auth-shell">' + authBrandPanelHtml() + authFormPanelHtml() + '</section>';
  if (msg) {
    const isSuccess = /thành công|đã gửi|đã đặt lại/i.test(msg);
    showAuthAlert(screen, msg, isSuccess);
  }
}

function renderAccountScreen(msg) {
  if (!isSignedIn()) { renderAuthScreen('Vui lòng đăng nhập để xem trang cá nhân.'); return; }
  if (msg !== undefined) notice.textContent = msg;
  const u = data.user;
  const perms = userPerms();
  const initial = (u.name || u.email || 'U').trim().charAt(0).toUpperCase();
  const savedCount = (data.saved || []).length;
  const dealsCount = (data.deals || []).length;
  const ownJobsCount = (data.own || []).filter(x => x.role === 'job').length;
  const incomingCount = (data.incoming || []).length;

  screen.innerHTML =
    '<section class="profile-wrap">' +
      '<div class="box profile-head">' +
        '<div class="avatar-circle" aria-hidden="true">' + esc(initial) + '</div>' +
        '<div class="profile-meta">' +
          '<h1>' + esc(u.name) + '</h1>' +
          '<p class="muted">' + esc(u.headline || 'Chưa cập nhật chức danh / chuyên môn') + (u.location ? ' · ' + esc(u.location) : '') + '</p>' +
          '<div class="profile-badges">' +
            '<span class="role-pill">' + esc(roleLabels[u.role] || u.role) + '</span>' +
            (u.emailVerified ? '<span class="badge-ok">Email đã xác thực</span>' : '<span class="badge-warn">Email chưa xác thực</span>') +
            (u.hasGoogle ? '<span class="badge-ok">Đã liên kết Google</span>' : '') +
          '</div>' +
        '</div>' +
        '<div class="profile-head-actions">' +
          (data.isAdmin ? '<a class="auth-link" href="/admin/">Bảng quản trị</a>' : '') +
          '<button type="button" data-auth-back>Quay lại trang chính</button>' +
        '</div>' +
      '</div>' +
      '<div class="stat-row">' +
        '<div class="box stat-card"><span>Việc đã lưu</span><strong>' + savedCount + '</strong></div>' +
        '<div class="box stat-card"><span>Hồ sơ / Báo giá đã gửi</span><strong>' + dealsCount + '</strong></div>' +
        '<div class="box stat-card"><span>Dự án đã đăng</span><strong>' + ownJobsCount + '</strong></div>' +
        '<div class="box stat-card"><span>Ứng viên nộp vào việc của bạn</span><strong>' + incomingCount + '</strong></div>' +
      '</div>' +
      '<div class="profile-grid">' +
        '<section class="box">' +
          '<h2>Thông tin cá nhân &amp; Vai trò</h2>' +
          '<p class="muted">Quyền hiện tại: ' +
            (perms.candidate ? 'Ứng tuyển / Chào giá' : '') +
            (perms.candidate && perms.employer ? ' · ' : '') +
            (perms.employer ? 'Đăng việc / Tuyển dụng' : '') +
            (perms.admin ? ' · Quản trị hệ thống' : '') +
          '</p>' +
          '<form data-auth-form="updateProfile">' +
            '<label>Họ và tên<input name="name" required maxlength="100" value="' + esc(u.name || '') + '"></label>' +
            '<label>Chức danh / Chuyên môn<input name="headline" maxlength="150" placeholder="VD: Kỹ sư tự động hóa / Kế toán tổng hợp" value="' + esc(u.headline || '') + '"></label>' +
            (u.role === 'admin'
              ? '<label>Vai trò<input disabled value="Quản trị BPE (toàn quyền)"></label>'
              : '<label>Vai trò hoạt động<select name="role">' +
                  '<option value="candidate"' + (u.role === 'candidate' ? ' selected' : '') + '>Ứng viên / Freelancer</option>' +
                  '<option value="employer"' + (u.role === 'employer' ? ' selected' : '') + '>Nhà tuyển dụng / Doanh nghiệp</option>' +
                  '<option value="both"' + (u.role === 'both' ? ' selected' : '') + '>Cả hai (vừa nhận việc vừa tuyển dụng)</option>' +
                '</select></label>') +
            '<label>Số điện thoại<input name="phone" type="tel" maxlength="25" placeholder="09xxxxxxxx" value="' + esc(u.phone || '') + '"></label>' +
            '<label>Khu vực<input name="location" maxlength="120" placeholder="VD: TP. Hồ Chí Minh / Hà Nội / Từ xa" value="' + esc(u.location || '') + '"></label>' +
            '<label>Kỹ năng chính<input name="skills" maxlength="400" placeholder="VD: PLC, SCADA, AutoCAD, Thiết kế web" value="' + esc(u.skills || '') + '"></label>' +
            '<label>Giới thiệu bản thân<textarea name="bio" rows="3" maxlength="1000" placeholder="Tóm tắt kinh nghiệm và thế mạnh của bạn…">' + esc(u.bio || '') + '</textarea></label>' +
            '<label>Portfolio / Website<input name="website" type="url" maxlength="250" placeholder="https://..." value="' + esc(u.website || '') + '"></label>' +
            '<button class="primary" type="submit">Lưu trang cá nhân</button>' +
          '</form>' +
        '</section>' +
        '<section class="box">' +
          '<h2>Bảo mật &amp; Tài khoản</h2>' +
          '<div class="acct-info">' +
            '<p><strong>Email đăng nhập:</strong> ' + esc(u.email) + '</p>' +
            (!u.emailVerified ? '<p><button type="button" data-resend-verify>Gửi lại email xác thực</button></p>' : '') +
            '<p><strong>Google (Gmail):</strong> ' +
              (u.hasGoogle
                ? '<span class="badge-ok">Đã liên kết</span>'
                : (data.googleAuthEnabled ? '<a class="auth-link" href="/api/oauth/google.php">Liên kết Google</a>' : '<span class="muted">Chưa kích hoạt</span>')) +
            '</p>' +
          '</div>' +
          '<hr class="acct-divider">' +
          '<h3>' + (u.hasPassword ? 'Đổi mật khẩu' : 'Đặt mật khẩu đăng nhập') + '</h3>' +
          '<div class="auth-alert" data-auth-alert role="alert" aria-live="polite"></div>' +
          '<form data-auth-form="changePassword">' +
            (u.hasPassword ? passwordFieldHtml({ label: 'Mật khẩu hiện tại', name: 'currentPassword', autocomplete: 'current-password' }) : '') +
            passwordFieldHtml({ label: 'Mật khẩu mới', name: 'newPassword', minlength: 8, autocomplete: 'new-password', placeholder: 'Tối thiểu 8 ký tự (chữ và số)', showRules: true }) +
            passwordFieldHtml({ label: 'Nhập lại mật khẩu mới', name: 'confirmPassword', minlength: 8, autocomplete: 'new-password', placeholder: 'Nhập lại mật khẩu mới' }) +
            '<button class="primary" type="submit">Cập nhật mật khẩu</button>' +
          '</form>' +
          '<hr class="acct-divider">' +
          '<div class="auth-foot">' +
            '<button type="button" data-logout-all>Đăng xuất tất cả thiết bị</button>' +
            '<button type="button" data-logout>Đăng xuất</button>' +
          '</div>' +
        '</section>' +
      '</div>' +
    '</section>';
}

request = async function(action, payload) {
  const init = action
    ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, payload }) }
    : {};
  const response = await fetch('/api/state.php', init);
  let result = {};
  try { result = await response.json(); } catch {}
  if (!response.ok) {
    if (response.status === 401 && action) {
      authReturnPage = page;
      authMode = 'login';
      renderAuthScreen(result.error || 'Vui lòng đăng nhập để tiếp tục.');
    }
    const err = new Error(result.error || 'Không kết nối được máy chủ.');
    err.status = response.status;
    throw err;
  }
  return result;
};

loadState = async function() {
  const qs = new URLSearchParams(location.search);
  const urlNotice = qs.get('auth_notice') || qs.get('auth_error') || '';
  const urlReset = qs.get('reset') || '';
  if (urlNotice || urlReset) {
    qs.delete('auth_notice');
    qs.delete('auth_error');
    qs.delete('reset');
    const clean = location.pathname + (qs.toString() ? '?' + qs.toString() : '') + location.hash;
    history.replaceState(null, '', clean);
  }
  try {
    data = await request();
    ready = true;
    renderAuthNav();
    if (urlReset) {
      pendingResetToken = urlReset;
      authMode = 'reset';
      renderAuthScreen('');
    } else if (authReturnPage) {
      const target = authReturnPage;
      authReturnPage = '';
      go(target);
      if (urlNotice) notice.textContent = urlNotice;
    } else {
      render();
      notice.textContent = urlNotice;
    }
    scheduleExpiry();
  } catch (error) {
    ready = false;
    renderAuthNav();
    notice.textContent = error.message;
    screen.innerHTML = '<button data-retry>Thử tải lại</button>';
  }
};

document.addEventListener('click', async e => {
  const navItem = e.target.closest('#nav-links [data-view]');
  if (navItem) {
    const m = document.getElementById('nav-links');
    const burger = document.querySelector('header .nav-burger');
    if (m) m.classList.remove('is-open');
    if (burger) burger.setAttribute('aria-expanded', 'false');
  }
  const pwBtn = e.target.closest('[data-pw-toggle]');
  if (pwBtn) {
    const wrap = pwBtn.closest('.pw-wrap');
    const input = wrap && wrap.querySelector('input');
    if (input) {
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      pwBtn.setAttribute('aria-pressed', String(show));
      pwBtn.setAttribute('aria-label', show ? 'Ẩn mật khẩu' : 'Hiện mật khẩu');
      pwBtn.innerHTML = show ? authIcons.eyeOff : authIcons.eye;
    }
    return;
  }
  const tab = e.target.closest('[data-auth-tab]');
  if (tab) { authMode = tab.dataset.authTab; renderAuthScreen(''); return; }
  const openBtn = e.target.closest('[data-open-auth]');
  if (openBtn) { authReturnPage = page; authMode = openBtn.dataset.openAuth || 'login'; renderAuthScreen(''); return; }
  if (e.target.closest('[data-open-account]')) { renderAccountScreen(''); return; }
  if (e.target.closest('[data-auth-back]')) { notice.textContent = ''; render(); return; }
  if (e.target.closest('[data-logout]')) {
    await fetch('/api/auth.php', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'logout' }) });
    await loadState();
    notice.textContent = 'Đã đăng xuất.';
    return;
  }
  if (e.target.closest('[data-logout-all]')) {
    if (!window.confirm('Đăng xuất khỏi tất cả trình duyệt và thiết bị?')) return;
    await fetch('/api/auth.php', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'logoutAll' }) });
    await loadState();
    notice.textContent = 'Đã đăng xuất khỏi tất cả thiết bị.';
    return;
  }
  if (e.target.closest('[data-resend-verify]')) {
    notice.textContent = 'Đang gửi email xác thực…';
    const r = await fetch('/api/auth.php', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'resendVerify' }) });
    const res = await r.json();
    notice.textContent = res.message || res.error || '';
  }
});

document.addEventListener('change', e => {
  const radio = e.target.closest('.role-card input[type="radio"]');
  if (!radio) return;
  const grid = radio.closest('.role-grid');
  if (!grid) return;
  grid.querySelectorAll('.role-card').forEach(card => {
    const input = card.querySelector('input[type="radio"]');
    card.classList.toggle('is-selected', Boolean(input && input.checked));
  });
});

document.addEventListener('input', e => {
  if (e.target.matches('[data-pw-input]')) {
    updatePasswordRules(e.target);
  }
  const form = e.target.closest('form[data-auth-form]');
  if (form) {
    const panel = form.closest('.auth-form-panel, .box');
    const alertEl = panel && panel.querySelector('[data-auth-alert]');
    if (alertEl && !alertEl.classList.contains('is-success') && alertEl.textContent) {
      showAuthAlert(panel, '', false);
    }
  }
});

document.addEventListener('submit', async e => {
  const f = e.target.closest('form[data-auth-form]');
  if (!f) return;
  e.preventDefault();
  const panel = f.closest('.auth-form-panel, .box') || screen;
  const action = f.dataset.authForm;
  const fd = new FormData(f);
  const body = { action };
  for (const [k, v] of fd.entries()) body[k] = typeof v === 'string' ? (k.toLowerCase().includes('password') ? v : v.trim()) : v;

  if (action === 'register' || action === 'resetPassword') {
    if (!isStrongPassword(body.password)) {
      const msg = 'Mật khẩu cần tối thiểu 8 ký tự, bao gồm cả chữ cái và chữ số.';
      notice.textContent = msg;
      showAuthAlert(panel, msg, false);
      return;
    }
    if (body.password !== body.passwordConfirm) {
      const msg = 'Mật khẩu nhập lại không khớp.';
      notice.textContent = msg;
      showAuthAlert(panel, msg, false);
      return;
    }
  }
  if (action === 'changePassword') {
    if (!isStrongPassword(body.newPassword)) {
      const msg = 'Mật khẩu mới cần tối thiểu 8 ký tự, bao gồm cả chữ cái và chữ số.';
      notice.textContent = msg;
      showAuthAlert(panel, msg, false);
      return;
    }
    if (body.newPassword !== body.confirmPassword) {
      const msg = 'Mật khẩu nhập lại không khớp.';
      notice.textContent = msg;
      showAuthAlert(panel, msg, false);
      return;
    }
  }

  const btn = f.querySelector('button[type="submit"]');
  if (btn) btn.disabled = true;
  showAuthAlert(panel, '', false);
  notice.textContent = 'Đang xử lý…';
  try {
    const r = await fetch('/api/auth.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const res = await r.json();
    if (!r.ok) {
      const errMsg = res.error || 'Xác thực thất bại.';
      notice.textContent = errMsg;
      showAuthAlert(panel, errMsg, false);
      return;
    }
    if (action === 'forgotPassword') {
      const okMsg = res.message || 'Đã gửi hướng dẫn đặt lại mật khẩu.';
      notice.textContent = okMsg;
      showAuthAlert(panel, okMsg, true);
      return;
    }
    if (action === 'resetPassword') {
      pendingResetToken = '';
      authMode = 'login';
      renderAuthScreen(res.message || 'Đã đặt lại mật khẩu thành công.');
      return;
    }
    if (action === 'changePassword' || action === 'updateProfile') {
      await loadState();
      renderAccountScreen(res.message || 'Đã lưu thay đổi.');
      return;
    }
    await loadState();
    if (action === 'register' && res.verifyMailSent) {
      notice.textContent = 'Đăng ký thành công! Vui lòng kiểm tra email để xác thực tài khoản.';
    }
  } catch {
    const netMsg = 'Không kết nối được máy chủ.';
    notice.textContent = netMsg;
    showAuthAlert(panel, netMsg, false);
  } finally {
    if (btn) btn.disabled = false;
  }
});
