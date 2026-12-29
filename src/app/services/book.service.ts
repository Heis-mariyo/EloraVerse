import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { catchError, map, Observable, shareReplay, switchMap, throwError } from 'rxjs';
import { Book, GoogleBooksResponse, GoogleBookVolume } from '../model/book.type';

interface RuntimeConfig {
  googleBooksApiKey?: string;
}

interface GoogleBooksApiError {
  message?: string;
}

@Injectable({
  providedIn: 'root'
})
export class BookService {
  private http = inject(HttpClient);
  private readonly API_BASE = 'https://www.googleapis.com/books/v1/volumes';
  private readonly runtimeConfig$ = this.http.get<RuntimeConfig>('/runtime-config.json').pipe(
    catchError(error => {
      console.error('Error loading runtime configuration:', error);
      return throwError(() => new Error(
        'Unable to load app configuration. Run the app with npm start or rebuild it to generate runtime-config.json.'
      ));
    }),
    shareReplay({ bufferSize: 1, refCount: false })
  );

  searchBooks(query: string, maxResults: number = 10): Observable<Book[]> {
    const params = new HttpParams()
      .set('q', query)
      .set('maxResults', maxResults.toString());

    return this.request<GoogleBooksResponse>(this.API_BASE, params, 'search books').pipe(
      map(response => this.mapGoogleBooksToBooks(response))
    );
  }

  getTrendingBooks(maxResults: number = 10): Observable<Book[]> {
    const queries = ['bestseller', 'popular fiction', 'new releases'];
    const randomQuery = queries[Math.floor(Math.random() * queries.length)];

    const params = new HttpParams()
      .set('q', randomQuery)
      .set('orderBy', 'newest')
      .set('maxResults', maxResults.toString());

    return this.request<GoogleBooksResponse>(this.API_BASE, params, 'load trending books').pipe(
      map(response => this.mapGoogleBooksToBooks(response))
    );
  }

  getBookById(volumeId: string): Observable<Book> {
    return this.request<GoogleBookVolume>(
      `${this.API_BASE}/${encodeURIComponent(volumeId)}`,
      new HttpParams(),
      'fetch book'
    ).pipe(map(volume => this.mapSingleGoogleBookToBook(volume)));
  }

  private request<T>(url: string, params: HttpParams, action: string): Observable<T> {
    return this.runtimeConfig$.pipe(
      switchMap(config => {
        const apiKey = config.googleBooksApiKey?.trim();
        if (!apiKey) {
          return throwError(() => new Error(
            'Google Books API key is not configured. Set GOOGLE_BOOKS_API_KEY, then restart or rebuild the app.'
          ));
        }

        return this.http.get<T>(url, { params: params.set('key', apiKey) });
      }),
      catchError(error => {
        const message = this.getErrorMessage(error);
        console.error(`Error attempting to ${action}: ${message}`);
        return throwError(() => new Error(message));
      })
    );
  }

  private getErrorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      return this.getHttpErrorMessage(error);
    }
    if (error instanceof Error) {
      return error.message;
    }

    return 'Google Books request failed unexpectedly. Please try again later.';
  }

  private getHttpErrorMessage(error: HttpErrorResponse): string {
    const status = error.status;
    const googleError = this.getGoogleBooksApiError(error.error);

    if (status === 400 && googleError?.message?.toLowerCase().includes('api key not valid')) {
      return 'Google Books rejected the API key. Check that it was copied correctly, is active, and belongs to a project with Books API enabled.';
    }
    if (status === 429) {
      return 'Google Books API quota exceeded. Check your Google Cloud project quota or request an increase.';
    }
    if (status === 403) {
      return googleError?.message
        ? `Google Books API access was denied: ${googleError.message} Check the API and website restrictions.`
        : 'Google Books API access was denied. Check that the Books API is enabled and the key restrictions allow this website.';
    }
    if (status === 400) {
      return googleError?.message
        ? `Google Books rejected the request: ${googleError.message}`
        : 'Google Books rejected the request. Check the search terms and request parameters.';
    }
    if (status === 0) {
      return 'Could not connect to Google Books. Check your network connection and try again.';
    }

    return `Google Books request failed with HTTP ${status}. Please try again later.`;
  }

  private getGoogleBooksApiError(error: unknown): GoogleBooksApiError | undefined {
    if (typeof error !== 'object' || error === null || !('error' in error)) {
      return undefined;
    }

    const apiError = error.error;
    if (typeof apiError !== 'object' || apiError === null) {
      return undefined;
    }

    const message = 'message' in apiError && typeof apiError.message === 'string'
      ? apiError.message
      : undefined;
    return { message };
  }

  private mapGoogleBooksToBooks(response: GoogleBooksResponse): Book[] {
    if (!response.items || response.items.length === 0) {
      return [];
    }

    return response.items.map(item => this.mapSingleGoogleBookToBook(item));
  }

  private mapSingleGoogleBookToBook(volume: GoogleBookVolume): Book {
    const info = volume.volumeInfo;
    const identifiers = info.industryIdentifiers || [];
    return {
      id: volume.id,
      title: info.title || 'Unknown Title',
      authors: info.authors || ['Unknown Author'],
      author: info.authors?.join(', ') || 'Unknown Author',
      coverUrl: info.imageLinks?.thumbnail || info.imageLinks?.smallThumbnail || 'assets/placeholder-book.png',
      description: info.description,
      publishedDate: info.publishedDate,
      publisher: info.publisher,
      pageCount: info.pageCount,
      categories: info.categories,
      averageRating: info.averageRating,
      previewLink: info.previewLink || info.infoLink,
      isbn10: identifiers.find(identifier => identifier.type === 'ISBN_10')?.identifier,
      isbn13: identifiers.find(identifier => identifier.type === 'ISBN_13')?.identifier
    };
  }
}