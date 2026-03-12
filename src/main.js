const { invoke } = window.__TAURI__.core;

let searchInputEl;
let searchResultMsg;
let result = 'None';

function showNoImage(imgEl, placeholderEl) {
  imgEl.src = "";
  imgEl.style.display = "none";
  placeholderEl.style.display = "flex"; // .placeholderが中央揃えならflexがおすすめ
}

async function search_book() {
  try {
    // Rust側から Book オブジェクト（または null）が返ってくる
    const book = await invoke("search_book", {isbn: searchInputEl.value});
    console.log(book)
    if (book) {
      // 入力フォームに自動セット（手動編集も可能にする）
      document.querySelector("#title-input").value = book.title;
      document.querySelector("#author-input").value = book.author;
      document.querySelector("#isbn-input").value = book.id;

      let coverImg = document.querySelector("#book-cover");
      let noImage = document.querySelector("#no-image");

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

      searchResultMsg.textContent = "";
    } else {
      searchResultMsg.textContent = "見つかりませんでした。手動で入力してください。";
      // ISBNだけは入れてあげる
      document.querySelector("#isbn-input").value = searchInputEl.value;
    }
  } catch (error) {
    console.error("Rustエラー:", error);
    searchResultMsg.textContent = "通信または解析に失敗しました。";
  }
  searchInputEl.value = ''
}

window.addEventListener("DOMContentLoaded", () => {
  searchInputEl = document.querySelector("#search-input");
  searchResultMsg = document.querySelector("#search-result");
  document.querySelector("#search-form").addEventListener("submit", (e) => {
    e.preventDefault();
    search_book();
  });
});
