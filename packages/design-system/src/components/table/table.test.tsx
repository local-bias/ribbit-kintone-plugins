import { renderInShadow } from '@repo/shadow-dom/testing';
import { describe, expect, it } from 'vitest';
import {
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeaderCell,
  TableRow,
} from './table';

describe('Table', () => {
  it('stickyHeader / stickyTop / stickyStart / z-20 / scope 既定値を正しく付与する', () => {
    const view = renderInShadow(
      <TableContainer maxHeightClassName='max-h-120'>
        <Table stickyHeader>
          <TableHead>
            <TableRow>
              <TableHeaderCell stickyTop stickyStart>
                項目
              </TableHeaderCell>
              <TableHeaderCell stickyTop>値</TableHeaderCell>
            </TableRow>
          </TableHead>
          <TableBody>
            <TableRow>
              <TableCell stickyStart>名前</TableCell>
              <TableCell>テスト</TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </TableContainer>
    );

    const container = view.shadowRoot.querySelector('.rb-root')?.firstElementChild as HTMLElement;
    expect(container.className).toContain('max-h-120');

    const table = view.shadowRoot.querySelector('table');
    expect(table?.getAttribute('data-sticky-header')).toBe('true');

    const headers = view.shadowRoot.querySelectorAll('th');
    expect(headers[0]?.getAttribute('scope')).toBe('col');
    expect(headers[0]?.className).toContain('sticky');
    expect(headers[0]?.className).toContain('z-20');
    expect(headers[1]?.className).toContain('top-0');

    const cells = view.shadowRoot.querySelectorAll('td');
    expect(cells[0]?.className).toContain('left-0');
    expect(cells[1]?.textContent).toBe('テスト');
    view.unmount();
  });
});
