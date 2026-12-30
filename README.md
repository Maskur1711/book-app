## 📝 Submission Notes

### Peran yang Dipilih
**Fullstack (Junior) - Dimas Kurniawan**

Mengacu pada [TASKS_FULLSTACK.md](TASKS_FULLSTACK.md), fitur yang diimplementasikan meliputi:
1. **Pencarian Real-time dengan Debounce (`Library > Browse`)**: Pencarian berdasarkan judul buku dan penulis menggunakan custom hook `useDebounce` (`400ms`) serta parameter query `search` ke backend.
2. **Filter Kategori / Genre**: Filter berdasarkan genre (`genre`) yang bekerja bersamaan dengan pencarian dan dapat di-toggle melalui tombol filter.
3. **Halaman Detail Buku (`/books/:id`)**: Menampilkan sampul (dengan fallback placeholder jika gambar gagal dimuat), judul, penulis, genre, jumlah halaman, peringkat, status baca, dan tombol **Add to Library** (`PUT /api/books/:id`).
4. **Rute Backend `GET /api/books/<int:book_id>` & Filter `GET /api/books`**: Mendukung pengambilan satu buku berdasarkan ID (mengembalikan `404` jika tidak ditemukan) serta filtering berdasarkan `search` dan `genre`.
5. **Loading Skeleton, Empty State & Error Handling**: Skeleton loading saat load awal maupun pencarian, empty state di tengah area konten dengan tombol reset, serta pesan error ramah saat API tidak dapat dijangkau disertai tombol coba lagi (**Try again** / **Retry**).
6. **Persistensi Status Pencarian & Filter**: Nilai `search`, `genre`, `tab`, dan `view` disimpan di URL query params sehingga tetap terjaga saat kembali dari halaman detail.

### Cara Menjalankan & Menguji

#### 1. Backend (`backend/`)
```bash
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
python3 app.py
```
Server Flask berjalan di `http://0.0.0.0:5001` (atau `http://127.0.0.1:5001` jika menggunakan konfigurasi dari `env.development`).

#### 2. Frontend (`frontend/`)
```bash
cd frontend
npm install
npm run dev
```
Aplikasi frontend berjalan di `http://localhost:8080` (sesuai konfigurasi `vite.config.ts`).
-----


Note :
Tidak bisa push ke main repo asli karena repo nya hanya read only jadi saya membuat repo sendiri
