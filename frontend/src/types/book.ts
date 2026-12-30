export type BookStatus = 'read' | 'reading' | 'want-to-read';

export interface Book {
  id: number;
  title: string;
  author: string;
  cover: string;
  rating: number;
  pages: number;
  genre: string;
  status: BookStatus;
}
