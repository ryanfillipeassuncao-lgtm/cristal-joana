document.querySelectorAll('.tab').forEach(btn=>btn.addEventListener('click',()=>{
  document.querySelectorAll('.tab').forEach(x=>x.classList.remove('active'));
  document.querySelectorAll('.tab-content').forEach(x=>x.classList.add('hidden'));
  btn.classList.add('active');
  const id=btn.dataset.tab==='apo apoiadores'?'apoiadores':btn.dataset.tab;
  document.getElementById(id).classList.remove('hidden');
}));

const modal=document.getElementById('donation-modal');
const choices=[10,20,30,50,100,200];
function donate(){ modal.classList.remove('hidden'); }
function closeModal(){ modal.classList.add('hidden'); }
document.querySelectorAll('.donate').forEach(b=>b.addEventListener('click', donate));
document.querySelector('.close')?.addEventListener('click', closeModal);
modal?.addEventListener('click',e=>{if(e.target===modal)closeModal()});

const amountBox=document.getElementById('donation-options');
if(amountBox){
  choices.forEach(value=>{
    const button=document.createElement('button');
    button.type='button'; button.className='amount-choice';
    button.textContent=`R$ ${value},00`;
    button.addEventListener('click',()=>createPix(value));
    amountBox.appendChild(button);
  });
}
async function createPix(amount){
  const status=document.getElementById('pix-status');
  status.textContent='Solicitando PIX com segurança…';
  document.getElementById('pix-result').classList.add('hidden');
  try{
    const response=await fetch('/api/pix/create',{
      method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({amount})
    });
    const data=await response.json();
    if(!response.ok) throw new Error(data.detail || data.error || 'Não foi possível gerar o PIX.');
    const provider=data.provider||{};
    const pixText=provider.pixCopyPaste||provider.copyPaste||provider.emv||provider.qrCodeText||provider.payload;
    const qrUrl=provider.qrCodeUrl||provider.qr_code_url;
    if(pixText){
      document.getElementById('pix-copy').value=pixText;
      document.getElementById('pix-copy-wrap').classList.remove('hidden');
    }
    if(qrUrl){
      const img=document.getElementById('pix-qr'); img.src=qrUrl;
      img.classList.remove('hidden');
    }
    document.getElementById('pix-result').classList.remove('hidden');
    status.textContent=pixText||qrUrl?'PIX recebido. Confira os dados antes de pagar.':'A API respondeu, mas precisamos mapear os campos do QR Code/PIX conforme a resposta oficial.';
  }catch(error){status.textContent=error.message;}
}
document.getElementById('copy-pix')?.addEventListener('click',async()=>{
  const value=document.getElementById('pix-copy').value;
  try{await navigator.clipboard.writeText(value);document.getElementById('copy-pix').textContent='Copiado!';}
  catch{document.getElementById('pix-status').textContent='Não foi possível copiar automaticamente. Selecione e copie o código.';}
});
