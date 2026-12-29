import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BookRingCarouselComponent } from './book-ring-carousel.component';
import { Book } from '../../model/book.type';

describe('BookRingCarouselComponent', () => {
  let component: BookRingCarouselComponent;
  let fixture: ComponentFixture<BookRingCarouselComponent>;

  const sampleBooks: Book[] = [
    { id: 'b1', title: 'First Book', authors: ['Author One'], author: 'Author One', coverUrl: 'https://example.com/1.jpg' },
    { id: 'b2', title: 'Second Book', authors: ['Author Two'], author: 'Author Two', coverUrl: 'https://example.com/2.jpg' },
    { id: 'b3', title: 'Third Book', authors: ['Author Three'], author: 'Author Three', coverUrl: 'https://example.com/3.jpg' },
  ];

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BookRingCarouselComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(BookRingCarouselComponent);
    component = fixture.componentInstance;
    component.autoRotateIntervalMs = 0;
    component.books = sampleBooks;
    fixture.detectChanges();
  });

  it('should create and display the first book in the spotlight', () => {
    expect(component).toBeTruthy();
    const titleEl = fixture.nativeElement.querySelector('.ring-spotlight-title') as HTMLElement;
    const authorEl = fixture.nativeElement.querySelector('.ring-spotlight-author') as HTMLElement;
    expect(titleEl.textContent?.trim()).toBe('First Book');
    expect(authorEl.textContent?.trim()).toBe('Author One');
  });

  it('navigates next and previous with wrap-around', () => {
    const prevBtn = fixture.nativeElement.querySelector('button[aria-label="Previous book"]') as HTMLButtonElement;
    const nextBtn = fixture.nativeElement.querySelector('button[aria-label="Next book"]') as HTMLButtonElement;

    prevBtn.click();
    fixture.detectChanges();
    expect(component.activeIndex).toBe(2);
    expect((fixture.nativeElement.querySelector('.ring-spotlight-title') as HTMLElement).textContent?.trim()).toBe('Third Book');

    nextBtn.click();
    fixture.detectChanges();
    expect(component.activeIndex).toBe(0);
    expect((fixture.nativeElement.querySelector('.ring-spotlight-title') as HTMLElement).textContent?.trim()).toBe('First Book');
  });

  it('focuses a book when its ring card is clicked', () => {
    const cards = fixture.nativeElement.querySelectorAll('.ring-card') as NodeListOf<HTMLButtonElement>;
    expect(cards.length).toBe(3);

    cards[1].click();
    fixture.detectChanges();
    expect(component.activeIndex).toBe(1);
    expect((fixture.nativeElement.querySelector('.ring-spotlight-title') as HTMLElement).textContent?.trim()).toBe('Second Book');
  });

  it('supports keyboard ArrowLeft and ArrowRight navigation', () => {
    const region = fixture.nativeElement.querySelector('.ring-carousel') as HTMLElement;
    region.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    fixture.detectChanges();
    expect(component.activeIndex).toBe(1);

    region.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }));
    fixture.detectChanges();
    expect(component.activeIndex).toBe(0);
  });

  it('renders nothing when books array is empty', () => {
    fixture.componentRef.setInput('books', []);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.ring-carousel')).toBeNull();
  });
});
