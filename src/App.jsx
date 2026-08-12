import { useState } from 'react'
import imageCompression from 'browser-image-compression'
import { jsPDF } from 'jspdf'
import './App.css'

function App() {
  const [images, setImages] = useState([])
  const [isProcessing, setIsProcessing] = useState(false)

  // Обробка завантажених файлів зі стисненням
  const handleImageUpload = async (event) => {
    const files = Array.from(event.target.files)
    setIsProcessing(true)

    const newImages = []
    for (let file of files) {
      // Налаштування для стиснення (щоб браузер айфона не "впав")
      const options = {
        maxSizeMB: 1.5,
        maxWidthOrHeight: 1920,
        useWebWorker: true
      }
      try {
        const compressedFile = await imageCompression(file, options)
        const url = URL.createObjectURL(compressedFile)
        newImages.push({ id: Math.random().toString(), file: compressedFile, url })
      } catch (error) {
        console.error("Помилка стиснення:", error)
      }
    }

    setImages(prev => [...prev, ...newImages])
    setIsProcessing(false)
  }

  // Переміщення картинки вгору/вниз
  const moveImage = (index, direction) => {
    const newImages = [...images]
    if (direction === 'up' && index > 0) {
      [newImages[index - 1], newImages[index]] = [newImages[index], newImages[index - 1]]
    } else if (direction === 'down' && index < newImages.length - 1) {
      [newImages[index + 1], newImages[index]] = [newImages[index], newImages[index + 1]]
    }
    setImages(newImages)
  }

  // Видалення картинки
  const removeImage = (id) => {
    setImages(images.filter(img => img.id !== id))
  }

  // Генерація PDF
  const generatePDF = () => {
    if (images.length === 0) return
    setIsProcessing(true)

    const pdf = new jsPDF('p', 'mm', 'a4')
    const pageWidth = pdf.internal.pageSize.getWidth()
    const pageHeight = pdf.internal.pageSize.getHeight()

    images.forEach((img, index) => {
      if (index !== 0) pdf.addPage()
      // Додаємо картинку. Вона розтягнеться на ширину сторінки
      pdf.addImage(img.url, 'JPEG', 0, 0, pageWidth, pageHeight, '', 'FAST')
    })

    // Спроба викликати нативне меню "Поділитися" на iOS
    const pdfBlob = pdf.output('blob')
    const file = new File([pdfBlob], "document.pdf", { type: "application/pdf" })

    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      navigator.share({
        files: [file],
        title: 'Готовий PDF',
      }).catch(err => console.log('Скасовано', err))
    } else {
      // Запасний варіант для ПК
      pdf.save("document.pdf")
    }
    setIsProcessing(false)
  }

  return (
    <div className="app-container">
      <header className="app-header">
        <h1>Створити PDF</h1>
      </header>
      
      <main className="app-main">
        <label className="upload-btn">
          Додати фотографії
          <input type="file" multiple accept="image/*" onChange={handleImageUpload} />
        </label>

        {isProcessing && <p className="status-text">Обробка файлів...</p>}

        <div className="image-list">
          {images.map((img, index) => (
            <div key={img.id} className="image-card">
              <img src={img.url} alt={`Preview ${index}`} />
              <div className="controls">
                <button onClick={() => moveImage(index, 'up')} disabled={index === 0}>⬆️</button>
                <button onClick={() => moveImage(index, 'down')} disabled={index === images.length - 1}>⬇️</button>
                <button onClick={() => removeImage(img.id)} className="delete-btn">❌</button>
              </div>
            </div>
          ))}
        </div>

        {images.length > 0 && (
          <button className="generate-btn" onClick={generatePDF} disabled={isProcessing}>
            Згенерувати PDF
          </button>
        )}
      </main>
    </div>
  )
} 

export default App