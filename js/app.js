// ================= CẤU HÌNH KẾT NỐI SUPABASE =================
const SUPABASE_URL = 'https://ygyqszibdisrwtzfvpty.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_O0GtMlPJUo2u6DIXQrP_Tg_z7BdBJvV';

const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// Bản đồ phân quyền tài khoản Email -> Tên Đội hình tương ứng
const SUPER_ADMIN_EMAIL = 'bchxtn2027@gmail.com';
const EMAIL_TO_TEAM_MAP = {
    'bchxtn2027@gmail.com': 'Ban Chỉ huy Chiến dịch',
    'dhlinhxuanxtn2027@gmail.com': 'Đội hình Thường trực Phường Linh Xuân',
    'dhhiepbinhxtn2027@gmail.com': 'Đội hình Thường trực Phường Hiệp Bình',
    'dhtangnhonphuxtn2027@gmail.com': 'Đội hình Thường trực Phường Tăng Nhơn Phú',
    'dhphuoclongxtn2027@gmail.com': 'Đội hình Thường trực Phường Phước Long',
    'dhhaucanxtn2027@gmail.com': 'Đội hình Hậu cần',
    'dhphongvienxtn2027@gmail.com': 'Đội hình Phóng viên'
};

// Hàm tiện ích hiển thị thông báo
function showAlert(elementId, message, type) {
    const el = document.getElementById(elementId);
    if (!el) return;
    el.textContent = message;
    el.className = `alert-box ${type === 'error' ? 'alert-error' : 'alert-success'}`;
    el.style.display = 'block';
}

// Hàm tách mảng URL ảnh từ dữ liệu bài viết
function parseImageUrls(rawImageUrl) {
    if (!rawImageUrl) return [];
    try {
        const parsed = JSON.parse(rawImageUrl);
        return Array.isArray(parsed) ? parsed : [rawImageUrl];
    } catch (e) {
        return [rawImageUrl];
    }
}

// ================= 1. TẢI HOẠT ĐỘNG RA TRANG CHỦ & MỞ XEM CHI TIẾT =================
function openArticleModal(item, imageUrls, dateText) {
    let modal = document.getElementById('articleDetailModal');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'articleDetailModal';
        modal.className = 'article-modal-overlay';
        modal.innerHTML = `
            <div class="article-modal-box">
                <button type="button" class="modal-close-btn" id="closeArticleModal" aria-label="Đóng">&times;</button>
                <span class="activity-team-tag" id="modalTeamTag"></span>
                <h2 class="modal-article-title" id="modalTitle"></h2>
                <div class="modal-article-date" id="modalDate"></div>
                <div class="modal-article-content" id="modalContent"></div>
                <div class="modal-article-images" id="modalImages"></div>
            </div>
        `;
        document.body.appendChild(modal);

        modal.addEventListener('click', (e) => {
            if (e.target === modal || e.target.id === 'closeArticleModal') {
                modal.classList.remove('open');
                document.body.style.overflow = '';
            }
        });
    }

    document.getElementById('modalTeamTag').textContent = item.team_name;
    document.getElementById('modalTitle').textContent = item.title;
    document.getElementById('modalDate').textContent = `Đăng ngày ${dateText}`;
    document.getElementById('modalContent').textContent = item.content;

    const imagesContainer = document.getElementById('modalImages');
    imagesContainer.innerHTML = imageUrls
        .map(url => `<img src="${url}" alt="${item.title}" loading="lazy">`)
        .join('');

    modal.classList.add('open');
    document.body.style.overflow = 'hidden';
}

async function loadActivities() {
    const container = document.getElementById('activitiesContainer');
    if (!container) return;

    const { data, error } = await supabaseClient
        .from('activities')
        .select('*')
        .order('created_at', { ascending: false });

    if (error) {
        console.error('Lỗi tải hoạt động:', error);
        return;
    }

    if (!data || data.length === 0) return;

    container.innerHTML = '';
    data.forEach(item => {
        const imageUrls = parseImageUrls(item.image_url);
        const dateObj = item.created_at ? new Date(item.created_at) : new Date();
        const dateText = dateObj.toLocaleDateString('vi-VN');

        const badgeHTML = imageUrls.length > 1
            ? `<span class="photo-count-badge">📷 +${imageUrls.length} ảnh</span>`
            : '';

        const card = document.createElement('article');
        card.className = 'activity-card';
        card.innerHTML = `
            <div class="activity-thumb-wrap">
                <img src="${imageUrls[0]}" alt="${item.title}" loading="lazy">
                ${badgeHTML}
            </div>
            <div class="activity-body">
                <div>
                    <div class="activity-meta">
                        <span class="activity-team-tag">${item.team_name}</span>
                        <span class="activity-date">📅 ${dateText}</span>
                    </div>
                    <h4>${item.title}</h4>
                    <p class="activity-excerpt">${item.content}</p>
                </div>
                <span class="read-more-link">Xem chi tiết bài viết &rarr;</span>
            </div>
        `;

        card.addEventListener('click', () => openArticleModal(item, imageUrls, dateText));
        container.appendChild(card);
    });
}

// ================= 2. CỔNG ĐỘI TRƯỞNG (ĐĂNG NHẬP, PHÂN QUYỀN & QUẢN LÝ BÀI VIẾT) =================
const loginForm = document.getElementById('loginForm');
const postActivityBox = document.getElementById('postActivityBox');
const loginBox = document.getElementById('loginBox');

async function loadAdminActivities(userEmail) {
    const listContainer = document.getElementById('adminActivitiesList');
    const countBadge = document.getElementById('postCountBadge');
    if (!listContainer) return;

    const isSuperAdmin = userEmail.toLowerCase() === SUPER_ADMIN_EMAIL;
    const assignedTeam = EMAIL_TO_TEAM_MAP[userEmail.toLowerCase()];

    const titleEl = document.getElementById('manageSectionTitle');
    const descEl = document.getElementById('manageSectionDesc');
    if (titleEl && descEl) {
        if (isSuperAdmin) {
            titleEl.textContent = 'Quản trị toàn bộ Hoạt động Chiến dịch';
            descEl.textContent = 'Với quyền Ban Chỉ huy, bạn có thể xem và xóa bài viết của tất cả các đội hình';
        } else {
            titleEl.textContent = `Hoạt động đã đăng của ${assignedTeam || 'Đội hình'}`;
            descEl.textContent = 'Bạn có thể kiểm tra và gỡ bỏ các bài viết do đội hình mình đã đăng tải';
        }
    }

    let query = supabaseClient
        .from('activities')
        .select('*')
        .order('created_at', { ascending: false });

    if (!isSuperAdmin && assignedTeam) {
        query = query.eq('team_name', assignedTeam);
    }

    const { data, error } = await query;

    if (error) {
        listContainer.innerHTML = `<p class="empty-manage-text">Lỗi tải danh sách: ${error.message}</p>`;
        return;
    }

    if (countBadge) {
        countBadge.textContent = `${data ? data.length : 0} bài viết`;
    }

    if (!data || data.length === 0) {
        listContainer.innerHTML = '<p class="empty-manage-text">Chưa có bài viết hoạt động nào được đăng tải.</p>';
        return;
    }

    listContainer.innerHTML = '';
    data.forEach(item => {
        const imageUrls = parseImageUrls(item.image_url);
        const dateObj = item.created_at ? new Date(item.created_at) : new Date();
        const dateText = dateObj.toLocaleDateString('vi-VN');

        const row = document.createElement('div');
        row.className = 'admin-post-item';
        row.innerHTML = `
            <div class="admin-post-left">
                <img src="${imageUrls[0]}" alt="${item.title}" class="admin-post-thumb">
                <div class="admin-post-info">
                    <span class="admin-post-team">${item.team_name}</span>
                    <h5>${item.title}</h5>
                    <div class="admin-post-meta">📅 ${dateText} &bull; 📷 ${imageUrls.length} hình ảnh</div>
                </div>
            </div>
            <button type="button" class="btn-delete-post">🗑️ Xóa bài</button>
        `;

        const deleteBtn = row.querySelector('.btn-delete-post');
        deleteBtn.addEventListener('click', () => handleDeleteActivity(item, imageUrls, deleteBtn, userEmail));

        listContainer.appendChild(row);
    });
}

async function handleDeleteActivity(item, imageUrls, btn, userEmail) {
    const confirmed = confirm(`Bạn có chắc chắn muốn xóa vĩnh viễn bài viết:\n"${item.title}" (${item.team_name}) không?`);
    if (!confirmed) return;

    btn.disabled = true;
    btn.textContent = 'Đang xóa...';

    try {
        const { error: dbError } = await supabaseClient
            .from('activities')
            .delete()
            .eq('id', item.id);

        if (dbError) throw dbError;

        const fileNames = imageUrls
            .map(url => url.split('/activity-images/')[1])
            .filter(Boolean);

        if (fileNames.length > 0) {
            await supabaseClient.storage
                .from('activity-images')
                .remove(fileNames);
        }

        showAlert('manageAlert', `Đã xóa thành công bài viết "${item.title}"!`, 'success');
        await loadAdminActivities(userEmail);

    } catch (err) {
        showAlert('manageAlert', 'Không thể xóa bài viết: ' + err.message, 'error');
        btn.disabled = false;
        btn.textContent = '🗑️ Xóa bài';
    }
}

async function checkAuthSession() {
    if (!loginBox || !postActivityBox) return;
    const { data: { session } } = await supabaseClient.auth.getSession();

    if (session) {
        const userEmail = session.user.email;
        const isSuperAdmin = userEmail.toLowerCase() === SUPER_ADMIN_EMAIL;
        const assignedTeam = EMAIL_TO_TEAM_MAP[userEmail.toLowerCase()];

        loginBox.style.display = 'none';
        postActivityBox.style.display = 'block';
        document.getElementById('userEmailDisplay').textContent = userEmail;

        const roleBadge = document.getElementById('roleBadge');
        if (roleBadge) {
            if (isSuperAdmin) {
                roleBadge.textContent = 'Ban Chỉ huy (Toàn quyền)';
                roleBadge.classList.add('super-admin');
            } else {
                roleBadge.textContent = 'Đội trưởng';
                roleBadge.classList.remove('super-admin');
            }
        }

        const teamSelect = document.getElementById('activityTeam');
        if (teamSelect && assignedTeam) {
            teamSelect.value = assignedTeam;
        }

        loadAdminActivities(userEmail);
    } else {
        loginBox.style.display = 'block';
        postActivityBox.style.display = 'none';
    }
}

if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = document.getElementById('adminEmail').value.trim();
        const password = document.getElementById('adminPassword').value;

        const { error } = await supabaseClient.auth.signInWithPassword({ email, password });
        if (error) {
            showAlert('loginAlert', 'Sai email hoặc mật khẩu Đội trưởng!', 'error');
        } else {
            checkAuthSession();
        }
    });
}

const btnLogout = document.getElementById('btnLogout');
if (btnLogout) {
    btnLogout.addEventListener('click', async () => {
        await supabaseClient.auth.signOut();
        checkAuthSession();
    });
}

const activityForm = document.getElementById('activityForm');
if (activityForm) {
    activityForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = document.getElementById('btnPublish');
        const fileInput = document.getElementById('activityImage');
        const files = Array.from(fileInput.files);

        if (files.length === 0) {
            showAlert('postAlert', 'Vui lòng chọn ít nhất 1 hình ảnh hoạt động!', 'error');
            return;
        }

        btn.disabled = true;
        btn.textContent = `Đang tải lên ${files.length} ảnh và đăng bài...`;

        const teamName = document.getElementById('activityTeam').value;
        const title = document.getElementById('activityTitle').value.trim();
        const content = document.getElementById('activityContent').value.trim();

        try {
            const uploadedUrls = [];
            for (const file of files) {
                const fileExt = file.name.split('.').pop();
                const fileName = `${Date.now()}_${Math.random().toString(36).substring(2)}.${fileExt}`;

                const { error: uploadError } = await supabaseClient.storage
                    .from('activity-images')
                    .upload(fileName, file);

                if (uploadError) throw uploadError;

                const { data: publicUrlData } = supabaseClient.storage
                    .from('activity-images')
                    .getPublicUrl(fileName);

                uploadedUrls.push(publicUrlData.publicUrl);
            }

            const { error: dbError } = await supabaseClient
                .from('activities')
                .insert([{
                    team_name: teamName,
                    title: title,
                    content: content,
                    image_url: JSON.stringify(uploadedUrls)
                }]);

            if (dbError) throw dbError;

            showAlert('postAlert', `Đăng tải thành công hoạt động kèm ${files.length} hình ảnh!`, 'success');
            activityForm.reset();

            const { data: { session } } = await supabaseClient.auth.getSession();
            if (session) {
                const assignedTeam = EMAIL_TO_TEAM_MAP[session.user.email.toLowerCase()];
                const teamSelect = document.getElementById('activityTeam');
                if (teamSelect && assignedTeam) teamSelect.value = assignedTeam;
                loadAdminActivities(session.user.email);
            }

        } catch (err) {
            showAlert('postAlert', 'Lỗi khi đăng bài: ' + err.message, 'error');
        } finally {
            btn.disabled = false;
            btn.textContent = 'Đăng tải Hoạt động lên Website';
        }
    });
}

document.addEventListener('DOMContentLoaded', () => {
    loadActivities();
    checkAuthSession();
});