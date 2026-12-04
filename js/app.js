// ================= CẤU HÌNH KẾT NỐI SUPABASE =================
const SUPABASE_URL = 'https://ygyqszibdisrwtzfvpty.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_O0GtMlPJUo2u6DIXQrP_Tg_z7BdBJvV';

const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// Hàm tiện ích hiển thị thông báo
function showAlert(elementId, message, type) {
    const el = document.getElementById(elementId);
    if (!el) return;
    el.textContent = message;
    el.className = `alert-box ${type === 'error' ? 'alert-error' : 'alert-success'}`;
    el.style.display = 'block';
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

        // Đóng modal khi bấm nút X hoặc bấm ra vùng tối bên ngoài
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

    // Nếu chưa có hoạt động nào thì giữ nguyên khung thông báo trống
    if (!data || data.length === 0) return;

    container.innerHTML = '';
    data.forEach(item => {
        // Lấy danh sách URL ảnh (hỗ trợ cả bài cũ 1 ảnh và bài mới nhiều ảnh)
        let imageUrls = [];
        try {
            const parsed = JSON.parse(item.image_url);
            imageUrls = Array.isArray(parsed) ? parsed : [item.image_url];
        } catch (e) {
            imageUrls = [item.image_url];
        }

        // Định dạng ngày đăng
        const dateObj = item.created_at ? new Date(item.created_at) : new Date();
        const dateText = dateObj.toLocaleDateString('vi-VN');

        // Huy hiệu đếm số lượng ảnh nếu bài có từ 2 ảnh trở lên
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

        // Bấm vào bài viết để mở xem toàn bộ nội dung và tất cả hình ảnh
        card.addEventListener('click', () => openArticleModal(item, imageUrls, dateText));

        container.appendChild(card);
    });
}

// ================= 2. ĐĂNG KÝ CHIẾN SĨ (CHẶN TRÙNG MSSV) =================
const volunteerForm = document.getElementById('volunteerForm');
if (volunteerForm) {
    volunteerForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = document.getElementById('btnSubmitRegister');
        btn.disabled = true;
        btn.textContent = 'Đang kiểm tra thông tin...';

        const fullName = document.getElementById('fullName').value.trim();
        const mssv = document.getElementById('mssv').value.trim().toUpperCase();
        const className = document.getElementById('className').value.trim();
        const phone = document.getElementById('phone').value.trim();
        const teamName = document.getElementById('teamSelect').value;

        try {
            // Bước A: Kiểm tra xem MSSV này đã từng đăng ký đội hình nào chưa
            const { data: existing, error: checkError } = await supabaseClient
                .from('volunteers')
                .select('team_name')
                .eq('mssv', mssv)
                .maybeSingle();

            if (checkError) throw checkError;

            if (existing) {
                showAlert(
                    'registerAlert',
                    `Đăng ký không thành công! MSSV ${mssv} đã đăng ký tham gia tại "${existing.team_name}". Mỗi chiến sĩ chỉ được hoạt động ở 01 đội hình duy nhất.`,
                    'error'
                );
                btn.disabled = false;
                btn.textContent = 'Xác nhận Đăng ký Chiến sĩ';
                return;
            }

            // Bước B: Nếu chưa tồn tại, tiến hành lưu vào Database
            const { error: insertError } = await supabaseClient
                .from('volunteers')
                .insert([{
                    full_name: fullName,
                    mssv: mssv,
                    class_name: className,
                    phone: phone,
                    team_name: teamName
                }]);

            if (insertError) throw insertError;

            showAlert(
                'registerAlert',
                `Chúc mừng chiến sĩ ${fullName} (${mssv}) đã đăng ký thành công vào ${teamName}!`,
                'success'
            );
            volunteerForm.reset();

        } catch (err) {
            showAlert('registerAlert', 'Có lỗi xảy ra: ' + err.message, 'error');
        } finally {
            btn.disabled = false;
            btn.textContent = 'Xác nhận Đăng ký Chiến sĩ';
        }
    });
}

// ================= 3. CỔNG ĐỘI TRƯỞNG (ĐĂNG NHẬP & UPLOAD NHIỀU ẢNH) =================
const loginForm = document.getElementById('loginForm');
const postActivityBox = document.getElementById('postActivityBox');
const loginBox = document.getElementById('loginBox');

// Kiểm tra trạng thái đăng nhập khi mở trang quan-tri.html
async function checkAuthSession() {
    if (!loginBox || !postActivityBox) return;
    const { data: { session } } = await supabaseClient.auth.getSession();
    if (session) {
        loginBox.style.display = 'none';
        postActivityBox.style.display = 'block';
        document.getElementById('userEmailDisplay').textContent = session.user.email;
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

// Xử lý Upload NHIỀU ảnh & Đăng hoạt động mới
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
            // 1. Upload lần lượt tất cả các ảnh đã chọn lên Supabase Storage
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

            // 2. Lưu danh sách URL ảnh (dạng chuỗi JSON) vào bảng activities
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

        } catch (err) {
            showAlert('postAlert', 'Lỗi khi đăng bài: ' + err.message, 'error');
        } finally {
            btn.disabled = false;
            btn.textContent = 'Đăng tải Hoạt động lên Website';
        }
    });
}

// Khởi chạy tự động khi mở trang
document.addEventListener('DOMContentLoaded', () => {
    loadActivities();
    checkAuthSession();
});