// Learn more about Tauri commands at https://tauri.app/develop/calling-rust/
use serde::{Deserialize, Serialize};
// use quick_xml::events::Event;
// use quick_xml::reader::Reader;

#[derive(Serialize, Deserialize, Clone)]
pub struct Book {
    pub id: String,
    pub title: String,
    pub author: String,
    pub cover_img: String,
    // 将来的に追加したい項目
    // pub publisher: String,
    // pub description: String,
}

#[tauri::command]
fn output(name: &str) -> String {
    format!("Result: {}", name)
}

#[tauri::command]
async fn search_book(isbn: String) -> Result<Option<Book>, String> {
    // Google Books APIのエンドポイント
    let url = format!("https://www.googleapis.com/books/v1/volumes?q=isbn:{}", isbn);
    
    let response = reqwest::get(&url)
        .await
        .map_err(|e| e.to_string())?
        .json::<serde_json::Value>()
        .await
        .map_err(|e| e.to_string())?;

    // Google Booksは "items" 配列の中にデータが入っています
    if let Some(items) = response.get("items").and_then(|i| i.as_array()) {
        if let Some(book_data) = items.get(0) {
            let info = book_data.get("volumeInfo");
            
            let title = info.and_then(|v| v.get("title"))
                .and_then(|v| v.as_str()).unwrap_or("").to_string();
            
            // 著者は配列なので、最初の1人を抽出、またはカンマ区切りにします
            let authors = info.and_then(|v| v.get("authors"))
                .and_then(|v| v.as_array())
                .map(|a| a.iter().filter_map(|v| v.as_str()).collect::<Vec<_>>().join(", "))
                .unwrap_or_default();

            // 書影URLを取得
            let cover = info.and_then(|v| v.get("imageLinks"))
                .and_then(|v| v.get("thumbnail"))
                .and_then(|v| v.as_str()).unwrap_or("").to_string();

            // Googleの画像URLはデフォルトで http なので https に置換しておくと安全です
            let secure_cover = cover.replace("http://", "https://");

            return Ok(Some(Book {
                id: isbn,
                title,
                author: authors,
                cover_img: secure_cover,
            }));
        }
    }

    Ok(None)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![search_book,output])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
