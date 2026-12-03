// ================= CẤU HÌNH KẾT NỐI SUPABASE =================
// Thay 2 dòng dưới đây bằng Project URL và Anon Key từ dự án Supabase của bạn
const SUPABASE_URL = 'https://ygyqszibdisrwtzfvpty.supabase.co/rest/v1/';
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

// ================= 1. TẢI HOẠT ĐỘNG RA TRANG CHỦ =================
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

    // Nếu đã có hoạt động, xóa khung trống và hiển thị từng thẻ hoạt động
    container.innerHTML = '';
    data.forEach(item => {
        const card = document.createElement('div');
        card.className = 'activity-card';
        card.innerHTML = `
            <img src="${item.image_url}" alt="${item.title}" class="activity-img">
            <div class="activity-body">
                <span class="activity-team-tag">${item.team_name}</span>
                <h4>${item.title}</h4>
                <p>${item.content}</p>
            </div>
        `;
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

// ================= 3. CỔNG ĐỘI TRƯỞNG (ĐĂNG NHẬP & UPLOAD HOẠT ĐỘNG) =================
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

// Xử lý Upload ảnh & Đăng hoạt động mới
const activityForm = document.getElementById('activityForm');
if (activityForm) {
    activityForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = document.getElementById('btnPublish');
        btn.disabled = true;
        btn.textContent = 'Đang tải ảnh và đăng bài...';

        const teamName = document.getElementById('activityTeam').value;
        const title = document.getElementById('activityTitle').value.trim();
        const content = document.getElementById('activityContent').value.trim();
        const fileInput = document.getElementById('activityImage');
        const file = fileInput.files[0];

        try {
            // 1. Tạo tên file duy nhất và Upload ảnh lên Supabase Storage
            const fileExt = file.name.split('.').pop();
            const fileName = `${Date.now()}_${Math.random().toString(36).substring(2)}.${fileExt}`;

            const { error: uploadError } = await supabaseClient.storage
                .from('activity-images')
                .upload(fileName, file);

            if (uploadError) throw uploadError;

            // 2. Lấy đường dẫn công khai (Public URL) của ảnh vừa tải lên
            const { data: publicUrlData } = supabaseClient.storage
                .from('activity-images')
                .getPublicUrl(fileName);

            const imageUrl = publicUrlData.publicUrl;

            // 3. Lưu thông tin bài viết vào bảng activities
            const { error: dbError } = await supabaseClient
                .from('activities')
                .insert([{
                    team_name: teamName,
                    title: title,
                    content: content,
                    image_url: imageUrl
                }]);

            if (dbError) throw dbError;

            showAlert('postAlert', 'Đăng tải hoạt động thành công! Bài viết đã hiển thị trên Trang chủ.', 'success');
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