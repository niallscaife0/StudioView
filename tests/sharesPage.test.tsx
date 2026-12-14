import {render,screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {MemoryRouter} from 'react-router-dom';
import {expect,it,vi} from 'vitest';
import {SharesPage} from '../src/features/publication/SharesPage';
import {qrSvg} from '../src/domain/qr';

const service=vi.hoisted(()=>({
 list:vi.fn(async()=>[{id:'pub',archive_id:'b',expires_at:null,revoked_at:null}]),
 create:vi.fn(async()=>({token:'a'.repeat(64)})),
 revoke:vi.fn(async()=>{})
}));
vi.mock('../src/config',()=>({config:{sharingEnabled:true}}));
vi.mock('../src/app/AppContext',()=>{const repo={
 listArchives:async()=>[{id:'a',title:'Un'},{id:'b',title:'Deux'}],
 publications:service
};return {useApp:()=>({repo})};});
it('publie uniquement l’archive choisie et révoque le lien après confirmation',async()=>{
 const user=userEvent.setup();
 render(<MemoryRouter initialEntries={['/partages?archive=b']}><SharesPage/></MemoryRouter>);
 await user.click(await screen.findByRole('button',{name:'Créer le lien privé'}));
 const link=location.origin+'/visite#'+'a'.repeat(64);
 expect(await screen.findByLabelText('Lien privé')).toHaveValue(link);
 expect(service.create).toHaveBeenCalledWith('b',expect.any(String));
 expect(screen.getByAltText('QR code du lien privé')).toHaveAttribute('src','data:image/svg+xml;charset=utf-8,'+encodeURIComponent(qrSvg(link)));
 expect(screen.getByText('E-mail').getAttribute('href')).toContain(encodeURIComponent(link));
 await user.click(screen.getByText('Révoquer'));
 expect(service.revoke).not.toHaveBeenCalled();
 await user.click(screen.getByText('Confirmer la révocation'));
 expect(service.revoke).toHaveBeenCalledWith('pub');
 expect(screen.queryByLabelText('Lien privé')).toBeNull();
});
