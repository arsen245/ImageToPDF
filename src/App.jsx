import { useState } from 'react'
import imageCompression from 'browser-image-compression'
import { jsPDF } from 'jspdf'
import {
  DndContext,
  closestCenter,
  KeyboardSensor, 
  TouchSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  rectSortingStrategy,
  useSortable
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import './App.css'

// --- Окремий компонент для картки, яку можна перетягувати ---
// Додано пропс onPreview для обробки кліку по картинці
function SortableImageCard({ id, img, index, onRemove, onPreview }) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 100 : 'auto',
    opacity: isDragging ? 0.8 : 1,
    boxShadow: isDragging ? '0 10px 20px rgba(0,0,0,0.15)' : 'none',
  };

  return (
    <div ref={setNodeRef} style={style} className="image-card">
      <div className="image-card-content">
        <span className="image-info">{index + 1}</span>
        {/* Додано onClick для відкриття картинки */}
        <img 
          src={img.url} 
          alt={`Preview ${index}`} 
          onClick={() => onPreview(img.url)}
          className="clickable-image"
        />
      </div>
      <div className="controls">
        <button 
          className="drag-handle" 
          {...attributes} 
          {...listeners} 
          title="Перетягнути"
        >
          ⠿
        </button>
        <button onClick={() => onRemove(id)} className="delete-btn" title="Видалити">
          ❌
        </button>
      </div>
    </div>
  );
}
// -----------------------------------------------------------

function App() {
  const [images, setImages] = useState([])
  const [isProcessing, setIsProcessing] = useState(false)
  
  // Новий стан для збереження картинки, яку зараз переглядають
  const [previewImage, setPreviewImage] = useState(null)

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 5, 
      },
    }),
    useSensor(TouchSensor, { 
      activationConstraint: {
        delay: 250,
        tolerance: 5,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const handleImageUpload = async (event) => {
    const files = Array.from(event.target.files)
    setIsProcessing(true)

    const options = {
      maxSizeMB: 1.5,
      maxWidthOrHeight: 1920,
      useWebWorker: true
    }

    for (let file of files) {
      try {
        const compressedFile = await imageCompression(file, options)
        const url = URL.createObjectURL(compressedFile)
        const newImage = { id: `img-${Date.now()}-${Math.random()}`, file: compressedFile, url }
        
        setImages(prev => [...prev, newImage])
      } catch (error) {
        console.error("Помилка стиснення:", error)
      }
    }
    
    setIsProcessing(false)
  }

  const handleDragEnd = (event) => {
    const { active, over } = event;

    if (active.id !== over.id) {
      setImages((items) => {
        const oldIndex = items.findIndex((item) => item.id === active.id);
        const newIndex = items.findIndex((item) => item.id === over.id);
        
        return arrayMove(items, oldIndex, newIndex);
      });
    }
  }

  const removeImage = (id) => {
    setImages(images.filter(img => img.id !== id))
  }

  const getImageDimensions = (url) => {
    return new Promise((resolve) => {
      const img = new Image()
      img.onload = () => resolve({ width: img.width, height: img.height })
      img.src = url
    })
  }

  const generatePDF = async () => {
    if (images.length === 0) return
    setIsProcessing(true)

    const pdf = new jsPDF('p', 'mm', 'a4')
    const pageWidth = pdf.internal.pageSize.getWidth()
    const pageHeight = pdf.internal.pageSize.getHeight()

    for (let i = 0; i < images.length; i++) {
      if (i !== 0) pdf.addPage()

      const dim = await getImageDimensions(images[i].url)
      const imgRatio = dim.width / dim.height
      const pageRatio = pageWidth / pageHeight

      let renderWidth, renderHeight
      let x = 0, y = 0

      if (imgRatio > pageRatio) {
        renderWidth = pageWidth
        renderHeight = pageWidth / imgRatio
        y = (pageHeight - renderHeight) / 2 
      } else {
        renderHeight = pageHeight
        renderWidth = pageHeight * imgRatio
        x = (pageWidth - renderWidth) / 2 
      }

      pdf.addImage(images[i].url, 'JPEG', x, y, renderWidth, renderHeight, '', 'FAST')
    }

    pdf.save("document.pdf")
    setIsProcessing(false)
  }

  return (
    <div className="app-container">
      <header className="app-header">
        <h1>Створити PDF</h1>
        <p>Швидко об'єднайте фотографії в один документ</p>
      </header>
      
      <main className="app-main">
        <label className="upload-area">
          <span className="upload-icon">📸</span>
          <div className="upload-btn-text">
            Оберіть фотографії
          </div>
          <input type="file" multiple accept="image/*" onChange={handleImageUpload} />
          <span className="upload-hint">Підтримуються формати JPG, PNG, HEIC</span>
        </label>

        {isProcessing && <p className="status-text">Обробка файлів... Зачекайте</p>}

        {images.length === 0 && !isProcessing && (
          <div className="empty-state">
            Тут з'являться ваші фотографії.<br/>Ви зможете змінити їх порядок перед створенням PDF.
          </div>
        )}

        <DndContext 
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleDragEnd}
        >
          <div className="image-list">
            <SortableContext 
              items={images.map(i => i.id)}
              strategy={rectSortingStrategy}
            >
              {images.map((img, index) => (
                <SortableImageCard 
                  key={img.id} 
                  id={img.id} 
                  img={img} 
                  index={index} 
                  onRemove={removeImage}
                  onPreview={setPreviewImage} // Передаємо функцію для відкриття
                />
              ))}
            </SortableContext>
          </div>
        </DndContext>

        {images.length > 0 && (
          <button className="generate-btn" onClick={generatePDF} disabled={isProcessing}>
            {isProcessing ? 'Генерація...' : 'Згенерувати PDF'}
          </button>
        )}

        {/* Модальне вікно, яке з'являється лише якщо previewImage не null */}
        {previewImage && (
          <div className="modal-overlay" onClick={() => setPreviewImage(null)}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()}>
              <button className="modal-close" onClick={() => setPreviewImage(null)}>
                ✖
              </button>
              <img src={previewImage} alt="Повний розмір" />
            </div>
          </div>
        )}

      </main>
    </div>
  )
}

export default App