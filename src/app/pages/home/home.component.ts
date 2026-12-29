import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from "@angular/router";
import { BookService } from '../../services/book.service';
import { Book } from '../../model/book.type';
import { BookRingCarouselComponent } from '../../components/book-ring-carousel/book-ring-carousel.component';

@Component({
  selector: 'app-home',
  imports: [CommonModule, RouterLink, BookRingCarouselComponent],
  templateUrl: './home.component.html',
  styleUrl: './home.component.css',
})
export class HomeComponent implements OnInit {
  bookService = inject(BookService);
  
  trendingBooks: Book[] = [];
  isLoading = false;
  errorMessage = '';

  ngOnInit(): void {
    this.loadTrendingBooks();
  }

  loadTrendingBooks(): void {
    this.isLoading = true;
    this.errorMessage = '';
    this.bookService.getTrendingBooks(12).subscribe({
      next: (books) => {
        this.trendingBooks = books;
        this.isLoading = false;
      },
      error: (error) => {
        console.error('Error loading trending books:', error);
        this.isLoading = false;
        this.trendingBooks = [];
        this.errorMessage = error instanceof Error
          ? error.message
          : 'Unable to load books right now. Please try again later.';
      }
    });
  }
}
