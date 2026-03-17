use serde::{Deserialize, Serialize};

#[derive(Serialize, Deserialize, Clone)]
pub struct Book {
    pub isbn: String,
    pub title: String,
    pub author: String,
    pub cover_img: String,
    pub location: String,
}
