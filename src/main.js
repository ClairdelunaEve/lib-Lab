const { invoke } = window.__TAURI__.core;

let targetInputEl;
let resultMsg;
let modeInputEl;
let result = 'None';
let db;

function showNoImage(imgEl, placeholderEl) {
  imgEl.src = "";
  imgEl.style.display = "none";
  placeholderEl.style.display = "flex";
}

function show_book(book){
  // 入力フォームに自動セット（手動編集も可能にする）
  document.getElementById("title-input").value = book.title;
  document.getElementById("author-input").value = book.author;
  document.getElementById("isbn-input").value = book.isbn;

  let coverImg = document.getElementById("book-cover");
  let noImage = document.getElementById("no-image");

  if (book.cover_img && book.cover_img !== "") {
    // 画像URLが存在する場合
    coverImg.src = book.cover_img;
    coverImg.style.display = "block"; // 画像を表示
    noImage.style.display = "none";   // placeholderを隠す
  } else {
    // 画像URLが空の場合
    showNoImage(coverImg, noImage);
  }

  // 3. 画像の読み込みエラー（404など）への対策
  coverImg.onerror = () => {
    showNoImage(coverImg, noImage);
  };
}

function resetShowBook() {
  document.getElementById("title-input").value = "";
  document.getElementById("author-input").value = "";
  document.getElementById("isbn-input").value = "";
  document.getElementById("location-input").value = "";

  const coverImg = document.getElementById('book-cover');
  const noImage = document.getElementById('no-image');
  coverImg.src = "";
  coverImg.style.display = 'none';
  noImage.style.display = 'flex';
}

function resetRegisterBook(){
  document.getElementById("title-input").value = "";
  document.getElementById("author-input").value = "";
  document.getElementById("isbn-input").value = "";

  const coverImg = document.getElementById('book-cover');
  const noImage = document.getElementById('no-image');
  coverImg.src = "";
  coverImg.style.display = 'none';
  noImage.style.display = 'flex';
}

async function search_book() {
  if (modeInputEl.checked){
    console.log("データベースアクセスでの検索");
  }
  else{
    if (targetInputEl.value != ""){
      try {
        // Rust側から Book オブジェクト（または null）が返ってくる
        const book = await invoke("api_search_book", {isbn: targetInputEl.value});
        if (book) {
          show_book(book);
          resultMsg.textContent = "";
        } else {
          resultMsg.textContent = "見つかりませんでした。手動で入力してください。";
          // ISBNだけは入れてあげる
          document.getElementById("isbn-input").value = targetInputEl.value;
        }
      } catch (error) {
        console.error("Rustエラー:", error);
        resultMsg.textContent = "通信または解析に失敗しました。";
      }
    }
  }
  targetInputEl.value = "";
}

async function save_book() {
  const bookData = {
    isbn: document.getElementById('isbn-input').value,
    title: document.getElementById('title-input').value,
    author: document.getElementById('author-input').value,
    cover_img: document.getElementById('book-cover').src,
    location: document.getElementById('location-input').value
  };

  if (!bookData.title) return alert("タイトルは必須です");

  try {
    const sql = window.__TAURI__.sql;
    const db = await sql.load("sqlite:library.db");


    console.log([bookData.isbn, bookData.title, bookData.author, bookData.cover_img, bookData.location])
    await db.execute(
      "INSERT INTO books (isbn, title, author, cover_img, location) VALUES ($1, $2, $3, $4, $5)",
      [bookData.isbn, bookData.title, bookData.author, bookData.cover_img, bookData.location]
    );

    alert("蔵書に登録しました！");
    // resetRegisterBook();
  } catch (err) {
    console.error("保存失敗:", err);
    alert("データベースエラーが発生しました。");
  }
}

// 蔵書を表示するメイン関数
async function loadLibrary() {
  const libraryList = document.getElementById('search-mode-content');
  const sql = window.__TAURI__.sql;
  
  try {
    const db = await sql.load("sqlite:library.db");
    // DBから全件取得（登録日の新しい順）
    const books = await db.select("SELECT * FROM books ORDER BY created_at DESC");
    console.log(books)

    console.log(books)

    // リストを一旦クリア
    libraryList.innerHTML = "";

    if (books.length === 0) {
      libraryList.innerHTML = "<p class='status-msg'>まだ蔵書がありません。</p>";
      return;
    }

    // 本の数だけカードを作成
    books.forEach(book => {
      console.log(book)
      const card = document.createElement('div');
      card.className = 'book-card';
      
      // 画像がない場合のフォールバック処理
      const coverSrc = book.cover_img;

      card.innerHTML = `
        <div class="card-cover">
          <img src="${coverSrc}" alt="${book.title}" loading="lazy">
        </div>
        <div class="card-info">
          <p class="card-title">${book.title}</p>
        </div>
        <button class="delete-btn" onclick="deleteBook(${book.isbn})">削除</button>
      `;
      libraryList.appendChild(card);
    });
  } catch (err) {
    console.error("蔵書読み込み失敗:", err);
  }
}

// 削除機能もついでに実装！
async function deleteBook(id) {
  if (!confirm("この本を削除してもよろしいですか？")) return;

  try {
    const sql = window.__TAURI__.sql;
    const db = await sql.load("sqlite:library.db");
    await db.execute("DELETE FROM books WHERE isbn = $1", [isbn]);
    
    // 再読み込みして画面を更新
    loadLibrary();
  } catch (err) {
    console.error("削除失敗:", err);
  }
}

window.addEventListener("DOMContentLoaded", async () => {
  targetInputEl = document.getElementById("search-input");
  resultMsg = document.getElementById("search-result");
  modeInputEl = document.getElementById('radio-search');
  try {
    const sql = window.__TAURI__.sql;
    
    db = await sql.load("sqlite:library.db");
    console.log("Database connected!");
  } catch (err) {
    console.error("Connection error:", err);
  }
  
  document.querySelectorAll('input[name="mode"]').forEach(radio => {
    radio.addEventListener('change', (e) => {
      if (modeInputEl.checked){
        document.getElementById('register-mode-content').style.display = 'none';
        document.getElementById('search-mode-content').style.display = 'grid';
        document.getElementById('search-input').placeholder = 'キーワードを入力して検索...';
        loadLibrary();
      }
      else{
        resetShowBook();
        document.getElementById('register-mode-content').style.display = 'block';
        document.getElementById('search-mode-content').style.display = 'none';
        document.getElementById('search-input').placeholder = 'ISBNを入力して登録...';
      }
  });

  document.getElementById("search-form").addEventListener("submit", (e) => {
    e.preventDefault();
    search_book();
  });
  document.getElementById("db-register-btn").addEventListener("click", (e) => {
    e.preventDefault();
    save_book();
    console.log("保存処理")
  });
});
});
