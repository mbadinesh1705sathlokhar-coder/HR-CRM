import { Injectable, inject } from '@angular/core';
import { MasterListService } from './master-list.service';

@Injectable({
  providedIn: 'root'
})
export class PositionService {
  private readonly masterList = inject(MasterListService);

  readonly positions = this.masterList.positions;

  getPositions(): string[] {
    return this.masterList.getPositions();
  }

  addPosition(newPos: string): string {
    const trimmed = newPos.trim();
    if (!trimmed) return '';
    this.masterList.addPosition(trimmed);
    return trimmed;
  }
}
