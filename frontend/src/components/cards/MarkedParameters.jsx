import { useState } from "react";
import { format } from "date-fns";
import GraphModal from "../modals/graphModal.jsx";
import GraphsCard from "./graphsCard.jsx";

const MarkedParameters = () => {
  const [openModal, setOpenModal] = useState(false);
  const [selectedParameter, setSelectedParameter] = useState(null);

  const [hemoglobin, setHemoglobin] = useState({
    id: "Hemoglobin",
    color: "hsl(220, 90%, 50%)",
    data: [
      { date: "2023-01-15", value: 12.5 },
      { date: "2023-03-15", value: 13.0 },
      { date: "2023-06-15", value: 13.5 },
      { date: "2023-09-15", value: 14.0 },
    ],
    threshold: 13.0,
    unit: "g/dL",
  });

  const [glucoseTolerance, setGlucoseTolerance] = useState({
    id: "Glucose Tolerance",
    color: "hsl(0, 100%, 50%)",
    data: [
      { date: "2023-01-15", value: 130 },
      { date: "2023-03-15", value: 135 },
      { date: "2023-06-15", value: 140 },
      { date: "2023-09-15", value: 145 },
    ],
    threshold: 140,
    unit: "mg/dL",
  });

  const parameters = [hemoglobin, glucoseTolerance];

  const formatDate = (dateString) => {
    if (!dateString || isNaN(new Date(dateString).getTime())) return "";
    return format(new Date(dateString), "MMM d");
  };

  const handleCardClick = (parameter) => {
    setSelectedParameter(parameter);
    setOpenModal(true);
  };

  const handleSaveChanges = (newData) => {
    switch (selectedParameter.id) {
      case "Hemoglobin":
        setHemoglobin((prev) => ({ ...prev, data: newData }));
        break;
      case "Glucose Tolerance":
        setGlucoseTolerance((prev) => ({ ...prev, data: newData }));
        break;
      default:
        console.error("Unknown parameter:", selectedParameter.id);
    }
    setOpenModal(false);
  };

  return (
    <div className="bg-white bg-opacity-45 backdrop-blur-lg w-full shadow-lg rounded-lg p-6 border border-gray-200">
      <div className="md:w-2/3">
        <h2 className="text-lg font-semibold mb-4">Marked</h2>
        <GraphsCard
          parameters={parameters}
          handleCardClick={handleCardClick}
          formatDate={formatDate}
        />

        {selectedParameter && (
          <GraphModal
            openModal={openModal}
            setOpenModal={setOpenModal}
            selectedParameter={selectedParameter}
            onSave={handleSaveChanges}
          />
        )}
      </div>
    </div>
  );
};

export default MarkedParameters;
