import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Book } from '../model/book.type';
import { BookService } from './book.service';

describe('BookService', () => {
  let service: BookService;
  let httpTestingController: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting()
      ]
    });

    service = TestBed.inject(BookService);
    httpTestingController = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTestingController.verify());

  it('uses the configured key and maps book metadata including ISBNs', () => {
    let books: Book[] = [];
    service.searchBooks('test title').subscribe(result => books = result);

    httpTestingController.expectOne('/runtime-config.json').flush({
      googleBooksApiKey: 'test-key'
    });
    const request = httpTestingController.expectOne(
      request => request.url === 'https://www.googleapis.com/books/v1/volumes'
    );

    expect(request.request.params.get('key')).toBe('test-key');
    expect(request.request.params.get('q')).toBe('test title');
    request.flush({
      kind: 'books#volumes',
      totalItems: 1,
      items: [{
        kind: 'books#volume',
        id: 'volume-id',
        etag: 'etag',
        selfLink: 'https://www.googleapis.com/books/v1/volumes/volume-id',
        volumeInfo: {
          title: 'A Book',
          authors: ['An Author'],
          description: 'A description',
          imageLinks: { thumbnail: 'https://example.test/cover.jpg' },
          industryIdentifiers: [
            { type: 'ISBN_10', identifier: '0123456789' },
            { type: 'ISBN_13', identifier: '9780123456786' }
          ]
        }
      }]
    });

    expect(books[0]).toEqual(jasmine.objectContaining({
      id: 'volume-id',
      title: 'A Book',
      author: 'An Author',
      description: 'A description',
      coverUrl: 'https://example.test/cover.jpg',
      isbn10: '0123456789',
      isbn13: '9780123456786'
    }));
  });

  it('surfaces quota errors instead of converting them into empty results', () => {
    spyOn(console, 'error');
    let errorMessage = '';
    service.searchBooks('test').subscribe({
      error: error => errorMessage = error.message
    });

    httpTestingController.expectOne('/runtime-config.json').flush({
      googleBooksApiKey: 'test-key'
    });
    httpTestingController.expectOne(
      request => request.url === 'https://www.googleapis.com/books/v1/volumes'
    ).flush({
      error: { code: 429 }
    }, { status: 429, statusText: 'Too Many Requests' });

    expect(errorMessage).toContain('quota exceeded');
  });

  it('identifies an invalid Google API key from the API error body', () => {
    spyOn(console, 'error');
    let errorMessage = '';
    service.searchBooks('test').subscribe({
      error: error => errorMessage = error.message
    });

    httpTestingController.expectOne('/runtime-config.json').flush({
      googleBooksApiKey: 'test-key'
    });
    httpTestingController.expectOne(
      request => request.url === 'https://www.googleapis.com/books/v1/volumes'
    ).flush({
      error: {
        code: 400,
        message: 'API key not valid. Please pass a valid API key.',
        status: 'INVALID_ARGUMENT'
      }
    }, { status: 400, statusText: 'Bad Request' });

    expect(errorMessage).toContain('Google Books rejected the API key');
    expect(errorMessage).toContain('copied correctly');
  });

  it('uses the configured key for a single-volume request', () => {
    const result: { book?: Book | null } = {};
    service.getBookById('volume-id').subscribe(book => result.book = book);

    httpTestingController.expectOne('/runtime-config.json').flush({
      googleBooksApiKey: 'test-key'
    });
    const request = httpTestingController.expectOne(
      request => request.url === 'https://www.googleapis.com/books/v1/volumes/volume-id'
    );

    expect(request.request.params.get('key')).toBe('test-key');
    request.flush({
      kind: 'books#volume',
      id: 'volume-id',
      etag: 'etag',
      selfLink: 'https://www.googleapis.com/books/v1/volumes/volume-id',
      volumeInfo: { title: 'A Book' }
    });

    expect(result.book?.title).toBe('A Book');
  });

  it('reports a missing key without sending a Books API request', () => {
    spyOn(console, 'error');
    let errorMessage = '';
    service.searchBooks('test').subscribe({
      error: error => errorMessage = error.message
    });

    httpTestingController.expectOne('/runtime-config.json').flush({});

    expect(errorMessage).toContain('Google Books API key is not configured');
    httpTestingController.expectNone(
      request => request.url === 'https://www.googleapis.com/books/v1/volumes'
    );
  });
});
