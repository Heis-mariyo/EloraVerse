import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';

import { HomeComponent } from './home.component';
import { BookService } from '../../services/book.service';

describe('HomeComponent', () => {
  let component: HomeComponent;
  let fixture: ComponentFixture<HomeComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HomeComponent],
      providers: [provideRouter([]), {
        provide: BookService,
        useValue: { getTrendingBooks: () => of([]) }
      }]
    })
    .compileComponents();

    fixture = TestBed.createComponent(HomeComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('renders the 3D book ring carousel when trendingBooks are loaded', () => {
    component.trendingBooks = [
      { id: '1', title: 'Sample Book', authors: ['Jane Doe'], author: 'Jane Doe', coverUrl: 'https://example.com/cover.jpg' }
    ];
    component.isLoading = false;
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('app-book-ring-carousel')).not.toBeNull();
  });
});
